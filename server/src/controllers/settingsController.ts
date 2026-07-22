import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import { asyncHandler } from '../utils/asyncHandler';
import {
  UserSettings,
  defaultDashboardWidgets,
  IDashboardWidgets,
} from '../models/UserSettings';

async function getOrCreateSettings(userId: string) {
  let settings = await UserSettings.findOne({ user: userId });
  if (!settings) {
    settings = await UserSettings.create({ user: userId });
  }
  return settings;
}

export const getDashboardWidgets = asyncHandler(async (req: AuthRequest, res: Response) => {
  const settings = await getOrCreateSettings(String(req.user!._id));
  const widgets = settings.dashboardWidgets || defaultDashboardWidgets;
  res.json({ success: true, data: { dashboardWidgets: widgets } });
});

export const updateDashboardWidgets = asyncHandler(async (req: AuthRequest, res: Response) => {
  const settings = await getOrCreateSettings(String(req.user!._id));
  const incoming = req.body.dashboardWidgets as Partial<IDashboardWidgets>;
  settings.dashboardWidgets = {
    ...defaultDashboardWidgets,
    ...((settings.dashboardWidgets as any)?.toObject?.() ?? settings.dashboardWidgets ?? {}),
    ...incoming,
  };
  await settings.save();
  res.json({ success: true, data: { dashboardWidgets: settings.dashboardWidgets } });
});
