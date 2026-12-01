import { TextInputTypes } from '@patternfly/react-core';
import type { RunnableFilter } from 'types/Filters';
import { AllFilterTypes, FILTER_ACTION_APPEND } from 'types/Filters';
import { matchesSubProblemSearch } from './partitionTroubleshooting';
import type { TroubleshootingListItem } from './TroubleshootingListConfig';
import { troubleshootingCategoryLabels, troubleshootingSeverityLabels } from './TroubleshootingListConfig';

export const troubleshootingListFilters = (t: (key: string) => string): RunnableFilter<TroubleshootingListItem>[] => {
  const categories = troubleshootingCategoryLabels(t);
  const severities = troubleshootingSeverityLabels(t);

  return [
    {
      action: FILTER_ACTION_APPEND,
      category: 'Search',
      filterType: TextInputTypes.text,
      filterValues: [],
      placeholder: t('Filter by namespace, resource, or code...'),
      run: (item, active) =>
        active.filters.some(({ value }) => {
          const search = value.trim().toLowerCase();
          return item.subProblem
            ? matchesSubProblemSearch(item.issue, item.subProblem, search)
            : [item.issue.problem, item.issue.category, item.issue.description].some(field =>
                field?.toLowerCase().includes(search)
              );
        })
    },
    {
      action: FILTER_ACTION_APPEND,
      category: 'Severity',
      filterType: AllFilterTypes.select,
      filterValues: Object.entries(severities).map(([id, title]) => ({ id, title })),
      placeholder: t('Filter by Severity'),
      run: (item, active) => {
        const severity = item.subProblem?.severity ?? '';
        return active.filters.some(({ value }) => value === severity || value === severities[severity]);
      }
    },
    {
      action: FILTER_ACTION_APPEND,
      category: 'Category',
      filterType: AllFilterTypes.select,
      filterValues: Object.entries(categories).map(([id, title]) => ({ id, title })),
      placeholder: t('Filter by Category'),
      run: (item, active) =>
        active.filters.some(({ value }) => value === item.issue.category || value === categories[item.issue.category])
    },
    {
      action: FILTER_ACTION_APPEND,
      category: 'Namespace',
      filterType: TextInputTypes.text,
      filterValues: [],
      placeholder: t('Filter by Namespace'),
      run: (item, active) =>
        active.filters.some(({ value }) =>
          (item.target?.namespace ?? t('Mesh-wide')).toLowerCase().includes(value.trim().toLowerCase())
        )
    }
  ];
};

const severityRank = (severity?: string): number => {
  switch (severity) {
    case 'critical':
      return 0;
    case 'warning':
      return 1;
    default:
      return 2;
  }
};

export const troubleshootingSorts: Record<string, (a: TroubleshootingListItem, b: TroubleshootingListItem) => number> =
  {
    severity: (a, b) => severityRank(a.subProblem?.severity) - severityRank(b.subProblem?.severity),
    category: (a, b) => {
      const labels = troubleshootingCategoryLabels();
      return (labels[a.issue.category] ?? a.issue.category).localeCompare(labels[b.issue.category] ?? b.issue.category);
    },
    ns: (a, b) => (a.target?.namespace ?? '').localeCompare(b.target?.namespace ?? ''),
    resource: (a, b) => a.name.localeCompare(b.name),
    problem: (a, b) =>
      a.issue.problem.localeCompare(b.issue.problem) ||
      (a.subProblem?.issue ?? '').localeCompare(b.subProblem?.issue ?? '')
  };
