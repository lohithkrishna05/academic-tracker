import { Response } from 'express';
import { Types } from 'mongoose';
import { AuthRequest } from '../middleware/auth';
import { AppError } from '../middleware/errorHandler';
import { asyncHandler } from '../utils/asyncHandler';
import { User } from '../models/User';
import { Connection, IConnection, pairKeyFor } from '../models/Connection';
import { Notification } from '../models/Notification';

/** Friends see only this: no email, attendance or grades. */
const PUBLIC_FIELDS = 'name avatar year branch rollNumber';

type PublicProfile = {
  id: string;
  name: string;
  avatar?: string;
  year?: number;
  branch?: string;
  rollNumber?: string;
};

function toProfile(user: {
  _id: unknown;
  name: string;
  avatar?: string;
  year?: number;
  branch?: string;
  rollNumber?: string;
}): PublicProfile {
  return {
    id: String(user._id),
    name: user.name,
    avatar: user.avatar,
    year: user.year,
    branch: user.branch,
    rollNumber: user.rollNumber,
  };
}

function paramId(value: string | string[] | undefined, label: string): string {
  const id = Array.isArray(value) ? value[0] : value;
  if (!id || !Types.ObjectId.isValid(id)) throw new AppError(`Invalid ${label}`, 400);
  return id;
}

function escapeRegex(text: string) {
  return text.replace(/[.*+?^$()|[\]\\{}]/g, '\\$&');
}

function otherSide(connection: IConnection, me: string) {
  return String(connection.requester) === me ? connection.recipient : connection.requester;
}

type Relation = 'none' | 'friends' | 'outgoing' | 'incoming';

function relationOf(connection: IConnection | undefined, me: string): Relation {
  if (!connection) return 'none';
  if (connection.status === 'accepted') return 'friends';
  return String(connection.requester) === me ? 'outgoing' : 'incoming';
}

export const listConnections = asyncHandler(async (req: AuthRequest, res: Response) => {
  const me = String(req.user!._id);
  const connections = await Connection.find({
    $or: [{ requester: me }, { recipient: me }],
  }).sort({ updatedAt: -1 });

  const otherIds = connections.map((c) => otherSide(c, me));
  const users = await User.find({ _id: { $in: otherIds } }).select(PUBLIC_FIELDS);
  const byId = new Map(users.map((u) => [String(u._id), toProfile(u)]));

  const friends: (PublicProfile & { connectionId: string; since?: Date })[] = [];
  const incoming: { id: string; user: PublicProfile; createdAt: Date }[] = [];
  const outgoing: { id: string; user: PublicProfile; createdAt: Date }[] = [];

  for (const c of connections) {
    const user = byId.get(String(otherSide(c, me)));
    // The other account was deleted: skip rather than send a half-empty entry
    if (!user) continue;
    if (c.status === 'accepted') {
      friends.push({ ...user, connectionId: String(c._id), since: c.acceptedAt ?? c.updatedAt });
    } else if (String(c.recipient) === me) {
      incoming.push({ id: String(c._id), user, createdAt: c.createdAt });
    } else {
      outgoing.push({ id: String(c._id), user, createdAt: c.createdAt });
    }
  }

  friends.sort((a, b) => a.name.localeCompare(b.name));
  res.json({ success: true, data: { friends, incoming, outgoing } });
});

export const searchUsers = asyncHandler(async (req: AuthRequest, res: Response) => {
  const me = String(req.user!._id);
  const q = String(req.query.q ?? '').trim();
  if (q.length < 2) {
    res.json({ success: true, data: { users: [] } });
    return;
  }

  const pattern = new RegExp(escapeRegex(q), 'i');
  const exact = new RegExp(`^${escapeRegex(q)}$`, 'i');
  // Name and roll number match partially; email only matches exactly, so the search
  // can't be used to list everyone's addresses.
  const users = await User.find({
    _id: { $ne: me },
    isEmailVerified: true,
    $or: [{ name: pattern }, { rollNumber: pattern }, { email: exact }],
  })
    .select(PUBLIC_FIELDS)
    .limit(15);

  const connections = await Connection.find({
    pairKey: { $in: users.map((u) => pairKeyFor(me, String(u._id))) },
  });
  const byPair = new Map(connections.map((c) => [c.pairKey, c]));

  res.json({
    success: true,
    data: {
      users: users.map((u) => {
        const connection = byPair.get(pairKeyFor(me, String(u._id)));
        return {
          ...toProfile(u),
          relation: relationOf(connection, me),
          connectionId: connection ? String(connection._id) : undefined,
        };
      }),
    },
  });
});

export const sendRequest = asyncHandler(async (req: AuthRequest, res: Response) => {
  const me = String(req.user!._id);
  const targetId = paramId(req.body.userId, 'user');
  if (targetId === me) throw new AppError("You can't add yourself", 400);

  const target = await User.findOne({ _id: targetId, isEmailVerified: true }).select(PUBLIC_FIELDS);
  if (!target) throw new AppError('User not found', 404);

  const pairKey = pairKeyFor(me, targetId);
  const existing = await Connection.findOne({ pairKey });

  if (existing) {
    if (existing.status === 'accepted') throw new AppError('You are already friends', 409);
    if (String(existing.requester) === me) throw new AppError('Request already sent', 409);
    // They already asked us: sending back counts as accepting
    existing.status = 'accepted';
    existing.acceptedAt = new Date();
    await existing.save();
    await notify(targetId, `${req.user!.name} accepted your friend request`);
    res.json({ success: true, message: 'You are now friends', data: { relation: 'friends' } });
    return;
  }

  try {
    await Connection.create({ requester: me, recipient: targetId, pairKey, status: 'pending' });
  } catch (error) {
    // A parallel request for the same pair won the race
    if ((error as { code?: number }).code === 11000) {
      throw new AppError('Request already sent', 409);
    }
    throw error;
  }
  await notify(targetId, `${req.user!.name} sent you a friend request`);

  res.status(201).json({
    success: true,
    message: 'Friend request sent',
    data: { relation: 'outgoing' },
  });
});

export const acceptRequest = asyncHandler(async (req: AuthRequest, res: Response) => {
  const me = String(req.user!._id);
  const id = paramId(req.params.id, 'request');
  const connection = await Connection.findOneAndUpdate(
    { _id: id, recipient: me, status: 'pending' },
    { $set: { status: 'accepted', acceptedAt: new Date() } },
    { returnDocument: 'after' }
  );
  if (!connection) throw new AppError('Request not found', 404);
  await notify(String(connection.requester), `${req.user!.name} accepted your friend request`);
  res.json({ success: true, message: 'Friend request accepted' });
});

/** Declines an incoming request, or cancels one you sent. */
export const deleteRequest = asyncHandler(async (req: AuthRequest, res: Response) => {
  const me = String(req.user!._id);
  const id = paramId(req.params.id, 'request');
  const connection = await Connection.findOneAndDelete({
    _id: id,
    status: 'pending',
    $or: [{ requester: me }, { recipient: me }],
  });
  if (!connection) throw new AppError('Request not found', 404);
  res.json({
    success: true,
    message: String(connection.requester) === me ? 'Request cancelled' : 'Request declined',
  });
});

export const removeFriend = asyncHandler(async (req: AuthRequest, res: Response) => {
  const me = String(req.user!._id);
  const friendId = paramId(req.params.userId, 'user');
  const connection = await Connection.findOneAndDelete({
    pairKey: pairKeyFor(me, friendId),
    status: 'accepted',
  });
  if (!connection) throw new AppError('Friend not found', 404);
  res.json({ success: true, message: 'Friend removed' });
});

async function notify(userId: string, title: string) {
  try {
    await Notification.create({
      user: userId,
      type: 'friend',
      title,
      message: 'Open Friends to see your connections.',
      link: '/friends',
    });
  } catch (error) {
    // A notification failing must not undo the friend action itself
    console.error('Failed to create friend notification:', (error as Error).message);
  }
}
