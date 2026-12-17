export interface ClusterBadgeStyle {
  label: string;
  badgeClass: string;
  exportBg: string;
  exportText: string;
  exportBorder: string;
}

const CLUSTER_PALETTE = [
  {
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800',
    exportBg: '#ECFDF5',
    exportText: '#047857',
    exportBorder: '#A7F3D0',
  },
  {
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800',
    exportBg: '#EFF6FF',
    exportText: '#1D4ED8',
    exportBorder: '#BFDBFE',
  },
  {
    badgeClass:
      'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800',
    exportBg: '#F5F3FF',
    exportText: '#6D28D9',
    exportBorder: '#DDD6FE',
  },
  {
    badgeClass:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/60 dark:text-teal-300 dark:border-teal-800',
    exportBg: '#F0FDFA',
    exportText: '#0F766E',
    exportBorder: '#99F6E4',
  },
  {
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800',
    exportBg: '#EEF2FF',
    exportText: '#4338CA',
    exportBorder: '#C7D2FE',
  },
  {
    badgeClass:
      'bg-cyan-50 text-cyan-700 border-cyan-200 dark:bg-cyan-950/60 dark:text-cyan-300 dark:border-cyan-800',
    exportBg: '#ECFEFF',
    exportText: '#0E7490',
    exportBorder: '#A5F3FC',
  },
];

export function getClusterBadgeStyle(groupNum: number): ClusterBadgeStyle {
  const idx = (Math.max(1, groupNum) - 1) % CLUSTER_PALETTE.length;
  const palette = CLUSTER_PALETTE[idx];
  return {
    label: `G${groupNum}`,
    ...palette,
  };
}
