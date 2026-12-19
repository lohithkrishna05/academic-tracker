/** Branch codes offered at signup. Keep in sync with client/src/constants/academics.ts. */
export const BRANCHES = [
  'CSE',
  'IT',
  'AI&DS',
  'ECE',
  'EEE',
  'EIE',
  'ME',
  'CE',
  'CHE',
  'BT',
  'MME',
  'Other',
] as const;

export type Branch = (typeof BRANCHES)[number];

export const MIN_YEAR = 1;
export const MAX_YEAR = 5;

/** Suggested prep subjects per branch, added the first time a user opens Branch Prep. */
export const BRANCH_PREP_SUBJECTS: Record<string, { name: string; topics: string[] }[]> = {
  CSE: [
    { name: 'Data Structures & Algorithms', topics: ['Arrays & Strings', 'Linked Lists', 'Trees', 'Graphs', 'Dynamic Programming'] },
    { name: 'DBMS', topics: ['ER Model', 'SQL', 'Normalization', 'Transactions', 'Indexing'] },
    { name: 'Operating Systems', topics: ['Processes & Threads', 'Scheduling', 'Memory Management', 'Deadlocks', 'File Systems'] },
    { name: 'Computer Networks', topics: ['OSI & TCP/IP', 'Routing', 'Transport Layer', 'HTTP/DNS', 'Network Security'] },
    { name: 'OOP', topics: ['Classes & Objects', 'Inheritance', 'Polymorphism', 'Design Patterns'] },
    { name: 'System Design', topics: ['Scalability', 'Caching', 'Load Balancing', 'Databases at Scale'] },
  ],
  IT: [
    { name: 'Data Structures & Algorithms', topics: ['Arrays & Strings', 'Trees', 'Graphs', 'Dynamic Programming'] },
    { name: 'DBMS', topics: ['SQL', 'Normalization', 'Transactions', 'Indexing'] },
    { name: 'Operating Systems', topics: ['Processes', 'Memory Management', 'Deadlocks'] },
    { name: 'Computer Networks', topics: ['OSI & TCP/IP', 'Routing', 'HTTP/DNS'] },
    { name: 'Web Technologies', topics: ['HTML/CSS', 'JavaScript', 'REST APIs', 'Authentication'] },
  ],
  'AI&DS': [
    { name: 'Data Structures & Algorithms', topics: ['Arrays', 'Trees', 'Graphs', 'Dynamic Programming'] },
    { name: 'Probability & Statistics', topics: ['Distributions', 'Hypothesis Testing', 'Bayes Theorem', 'Regression'] },
    { name: 'Machine Learning', topics: ['Supervised Learning', 'Unsupervised Learning', 'Model Evaluation', 'Feature Engineering'] },
    { name: 'Deep Learning', topics: ['Neural Networks', 'CNNs', 'RNNs & Transformers', 'Optimization'] },
    { name: 'DBMS & SQL', topics: ['SQL Queries', 'Joins', 'Normalization', 'Window Functions'] },
  ],
  ECE: [
    { name: 'Signals & Systems', topics: ['LTI Systems', 'Fourier Transform', 'Laplace Transform', 'Z-Transform'] },
    { name: 'Digital Electronics', topics: ['Boolean Algebra', 'Combinational Circuits', 'Sequential Circuits', 'Memories'] },
    { name: 'Analog Electronics', topics: ['Diodes', 'BJT & MOSFET', 'Amplifiers', 'Op-Amps'] },
    { name: 'Communication Systems', topics: ['AM/FM', 'Digital Modulation', 'Noise', 'Information Theory'] },
    { name: 'Microprocessors', topics: ['8085/8086 Architecture', 'Instruction Set', 'Interfacing', 'Microcontrollers'] },
    { name: 'Electromagnetics', topics: ['Maxwell Equations', 'Wave Propagation', 'Transmission Lines', 'Antennas'] },
  ],
  EEE: [
    { name: 'Electrical Circuits', topics: ['Network Theorems', 'Transients', 'AC Analysis', 'Two-Port Networks'] },
    { name: 'Electrical Machines', topics: ['Transformers', 'DC Machines', 'Induction Motors', 'Synchronous Machines'] },
    { name: 'Power Systems', topics: ['Generation', 'Transmission', 'Load Flow', 'Protection'] },
    { name: 'Control Systems', topics: ['Transfer Functions', 'Stability', 'Root Locus', 'Bode Plots'] },
    { name: 'Power Electronics', topics: ['Thyristors', 'Converters', 'Inverters', 'Choppers'] },
  ],
  EIE: [
    { name: 'Measurements & Instrumentation', topics: ['Transducers', 'Bridges', 'Signal Conditioning', 'Data Acquisition'] },
    { name: 'Control Systems', topics: ['Transfer Functions', 'Stability', 'PID Control'] },
    { name: 'Digital Electronics', topics: ['Combinational Circuits', 'Sequential Circuits', 'ADC/DAC'] },
    { name: 'Process Control', topics: ['PLC', 'SCADA', 'Control Valves'] },
  ],
  ME: [
    { name: 'Thermodynamics', topics: ['Laws of Thermodynamics', 'Entropy', 'Power Cycles', 'Refrigeration'] },
    { name: 'Fluid Mechanics', topics: ['Fluid Statics', 'Bernoulli Equation', 'Viscous Flow', 'Turbomachinery'] },
    { name: 'Strength of Materials', topics: ['Stress & Strain', 'Bending', 'Torsion', 'Columns'] },
    { name: 'Theory of Machines', topics: ['Kinematics', 'Gears', 'Cams', 'Vibrations'] },
    { name: 'Manufacturing', topics: ['Casting', 'Machining', 'Welding', 'Metrology'] },
    { name: 'Heat Transfer', topics: ['Conduction', 'Convection', 'Radiation', 'Heat Exchangers'] },
  ],
  CE: [
    { name: 'Structural Analysis', topics: ['Determinate Structures', 'Indeterminate Structures', 'Influence Lines'] },
    { name: 'Geotechnical Engineering', topics: ['Soil Properties', 'Consolidation', 'Shear Strength', 'Foundations'] },
    { name: 'Fluid Mechanics & Hydraulics', topics: ['Open Channel Flow', 'Pipe Flow', 'Hydrology'] },
    { name: 'Transportation Engineering', topics: ['Highway Design', 'Pavements', 'Traffic Engineering'] },
    { name: 'Environmental Engineering', topics: ['Water Treatment', 'Wastewater', 'Air Pollution'] },
    { name: 'RCC & Steel Design', topics: ['Beams', 'Columns', 'Slabs', 'Connections'] },
  ],
  CHE: [
    { name: 'Chemical Thermodynamics', topics: ['Phase Equilibria', 'Chemical Equilibria', 'Solutions'] },
    { name: 'Mass Transfer', topics: ['Diffusion', 'Distillation', 'Absorption', 'Extraction'] },
    { name: 'Heat Transfer', topics: ['Conduction', 'Convection', 'Heat Exchangers', 'Evaporators'] },
    { name: 'Chemical Reaction Engineering', topics: ['Kinetics', 'Ideal Reactors', 'Non-ideal Flow'] },
    { name: 'Process Control', topics: ['Dynamics', 'Controllers', 'Stability'] },
  ],
  BT: [
    { name: 'Biochemistry', topics: ['Biomolecules', 'Enzymes', 'Metabolism'] },
    { name: 'Molecular Biology', topics: ['DNA Replication', 'Transcription', 'Translation', 'Gene Regulation'] },
    { name: 'Genetic Engineering', topics: ['Cloning', 'PCR', 'Vectors', 'CRISPR'] },
    { name: 'Bioprocess Engineering', topics: ['Fermentation', 'Bioreactors', 'Downstream Processing'] },
  ],
  MME: [
    { name: 'Physical Metallurgy', topics: ['Crystal Structure', 'Phase Diagrams', 'Heat Treatment'] },
    { name: 'Mechanical Metallurgy', topics: ['Dislocations', 'Strengthening', 'Fracture', 'Fatigue & Creep'] },
    { name: 'Extractive Metallurgy', topics: ['Thermodynamics', 'Iron Making', 'Steel Making'] },
    { name: 'Materials Characterization', topics: ['Microscopy', 'XRD', 'Mechanical Testing'] },
  ],
  Other: [
    { name: 'Aptitude', topics: ['Quantitative', 'Logical Reasoning', 'Verbal'] },
  ],
};

/** Every branch also gets aptitude, which most placement tests include. */
export const COMMON_PREP_SUBJECTS = [
  { name: 'Aptitude', topics: ['Quantitative', 'Logical Reasoning', 'Verbal', 'Puzzles'] },
];

export function prepSuggestionsFor(branch?: string) {
  const own = (branch && BRANCH_PREP_SUBJECTS[branch]) || [];
  const names = new Set(own.map((s) => s.name.toLowerCase()));
  return [...own, ...COMMON_PREP_SUBJECTS.filter((s) => !names.has(s.name.toLowerCase()))];
}
