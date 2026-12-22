import type { Scenario } from './model';

export const sample: Scenario = {
  name: 'Partner launch',
  source: 'sample',
  warnings: [],
  items: [
    { id: 'MKT-41', title: 'Launch film production', candidate: true, cost: 42000, value: 0 },
    { id: 'MKT-42', title: 'Webinar platform', candidate: true, cost: 5000, value: 0 },
    { id: 'MKT-43', title: 'Spanish interpreters', candidate: true, cost: 3000, value: 0 },

    { id: 'MKT-44', title: 'Edit teaser clips', candidate: false, cost: 0, value: 0 },
    { id: 'MKT-45', title: 'Open webinar registration', candidate: false, cost: 0, value: 0 },
    { id: 'MKT-46', title: 'Rehearse Spanish audio', candidate: false, cost: 0, value: 0 },

    { id: 'MKT-47', title: 'US partner webinar', candidate: false, cost: 0, value: 150000 },
    { id: 'MKT-48', title: 'LATAM partner webinar', candidate: false, cost: 0, value: 90000 },
    { id: 'MKT-49', title: 'LinkedIn teaser series', candidate: false, cost: 0, value: 0 },
  ],
  links: [
    { from: 'MKT-41', to: 'MKT-44' },
    { from: 'MKT-42', to: 'MKT-45' },
    { from: 'MKT-43', to: 'MKT-46' },
    { from: 'MKT-44', to: 'MKT-49' },
    { from: 'MKT-45', to: 'MKT-47' },
    { from: 'MKT-45', to: 'MKT-48' },
    { from: 'MKT-46', to: 'MKT-48' },
  ],
};
