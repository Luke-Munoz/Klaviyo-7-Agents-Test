export type AgentId = 'strategist' | 'cmo' | 'creative' | 'architect' | 'compliance' | 'retention';

export interface Agent {
  id: AgentId;
  name: string;
  role: string;
  description: string;
  icon: string;
}

export const AGENTS: Agent[] = [
  {
    id: 'strategist',
    name: 'Strategist',
    role: 'Orchestrator',
    description: 'Receives high-level goals and assigns tasks to the team.',
    icon: 'compass',
  },
  {
    id: 'cmo',
    name: 'CMO Specialist',
    role: 'Top-of-Funnel',
    description: 'Monitors web pop-ups, sign-in flows and maps opt-in adjustments.',
    icon: 'funnel',
  },
  {
    id: 'creative',
    name: 'Creative Strategist',
    role: 'Copy/Hook Writer',
    description: 'Creates creative briefs and highly converting copy.',
    icon: 'pen-tool',
  },
  {
    id: 'architect',
    name: 'Klaviyo Flow Architect',
    role: 'Builder',
    description: 'Configures flow steps, conditions, timing, and split actions.',
    icon: 'git-branch',
  },
  {
    id: 'compliance',
    name: 'Compliance Auditor',
    role: 'SMS/Email Expert',
    description: 'Audits data for legal compliance (quiet hours, frequency).',
    icon: 'shield-check',
  },
  {
    id: 'retention',
    name: 'Retention Analyst',
    role: 'Data Driven',
    description: 'Calculates LTV and dynamically segments at-risk buyers.',
    icon: 'pie-chart',
  },
];
