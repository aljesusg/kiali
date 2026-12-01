import { Bullseye, EmptyState, EmptyStateBody, Flex, Spinner, Switch } from '@patternfly/react-core';
import { ActionsColumn, SortByDirection } from '@patternfly/react-table';
import type { IAction } from '@patternfly/react-table';
import { ChatAIActions } from 'actions/ChatAIActions';
import { HistoryManager, URLParam } from 'app/History';
import { DefaultSecondaryMasthead } from 'components/DefaultSecondaryMasthead/DefaultSecondaryMasthead';
import { getFiltersFromURL, runFilters } from 'components/FilterList/FilterHelper';
import { StatefulFilters } from 'components/Filters/StatefulFilters';
import { RenderContent } from 'components/Nav/Page';
import { Refresh } from 'components/Refresh/Refresh';
import { VirtualList } from 'components/VirtualList/VirtualList';
import { RefreshIntervalManual } from 'config/Config';
import { useManualRefreshState, useRefreshInterval } from 'hooks/refresh';
import { useKialiDispatch, useKialiSelector } from 'hooks/redux';
import * as React from 'react';
import { useLocation } from 'react-router';
import { loadTroubleshootingScan } from 'services/AiTroubleshooting';
import { kialiStyle } from 'styles/StyleUtils';
import { PFSpacer } from 'styles/PfSpacer';
import { useKialiTranslation } from 'utils/I18nUtils';
import { writeHiddenSubProblemIds } from 'utils/TroubleshootingStorage';
import { partitionTroubleshootingIssues } from './partitionTroubleshooting';
import { TroubleshootingFixAction } from './TroubleshootingFixAction';
import { toTroubleshootingListItems } from './TroubleshootingListConfig';
import { troubleshootingListFilters, troubleshootingSorts } from './TroubleshootingListFilters';

const listStyle = kialiStyle({
  $nest: {
    '& .pf-v6-c-table': { minWidth: '48rem' },
    '& th .pf-v6-c-table__button-content': { gridTemplateColumns: 'max-content max-content' },
    '& th .pf-v6-c-table__sort-indicator': { marginInlineStart: PFSpacer.xs }
  }
});

export const TroubleshootingListPage: React.FC = () => {
  const { t } = useKialiTranslation();
  const dispatch = useKialiDispatch();
  const { search } = useLocation();
  const loaded = useManualRefreshState();
  const { lastRefreshAt, refreshInterval } = useRefreshInterval();
  const {
    error,
    hiddenSubProblemIds,
    issues,
    loaded: scanLoaded
  } = useKialiSelector(state => state.ai.troubleshooting);
  const filters = React.useMemo(() => troubleshootingListFilters(t), [t]);
  const activeFilters = React.useMemo(() => getFiltersFromURL(filters, new URLSearchParams(search)), [filters, search]);
  const params = new URLSearchParams(search);
  const showIgnored = params.get(URLParam.SHOW_IGNORED) === 'true';
  const requestedSort = params.get(URLParam.SORT) ?? '';
  const normalizedSort = requestedSort === 'finding' ? 'problem' : requestedSort;
  const sortParam = Object.hasOwn(troubleshootingSorts, normalizedSort) ? normalizedSort : 'severity';
  const direction =
    params.get(URLParam.DIRECTION) === SortByDirection.desc ? SortByDirection.desc : SortByDirection.asc;

  React.useEffect(() => {
    if (!loaded) {
      return;
    }

    let current = true;
    void loadTroubleshootingScan(dispatch, () => current);
    return () => {
      current = false;
    };
  }, [dispatch, lastRefreshAt, loaded]);

  React.useEffect(() => {
    writeHiddenSubProblemIds(hiddenSubProblemIds);
  }, [hiddenSubProblemIds]);

  const findings = React.useMemo(
    () => partitionTroubleshootingIssues(issues, hiddenSubProblemIds),
    [issues, hiddenSubProblemIds]
  );
  const ignoredRows = React.useMemo(() => toTroubleshootingListItems(findings.hidden), [findings]);
  const rows = React.useMemo(() => {
    if (error) {
      return [];
    }

    const items = showIgnored ? ignoredRows : toTroubleshootingListItems(findings.visible);
    const compare = troubleshootingSorts[sortParam];
    const groupByProblem = ['category', 'ns', 'severity'].includes(sortParam);
    return [...runFilters(items, filters, activeFilters)].sort((a, b) => {
      const primaryOrder = direction === SortByDirection.asc ? compare(a, b) : compare(b, a);
      if (primaryOrder !== 0) {
        return primaryOrder;
      }

      const problemOrder = groupByProblem
        ? a.issue.problem.localeCompare(b.issue.problem) || a.issue.id.localeCompare(b.issue.id)
        : 0;
      return problemOrder || a.rowKey.localeCompare(b.rowKey);
    });
  }, [activeFilters, direction, error, filters, findings, ignoredRows, showIgnored, sortParam]);

  const hiddenIds = new Set(hiddenSubProblemIds);
  const issuesById = new Map(issues.map(issue => [issue.id, issue]));
  const actions = rows.map(({ issue, rowKey, subProblem }) => {
    const wholeProblem = {
      id: issue.id,
      subProblemIds: issuesById.get(issue.id)?.subProblems.map(finding => finding.id) ?? []
    };
    const problemHidden = hiddenIds.has(issue.id);
    const items: IAction[] = [];

    if (subProblem && !problemHidden) {
      items.push({
        title: showIgnored ? t('Restore finding') : t('Hide finding'),
        onClick: () =>
          dispatch(
            showIgnored
              ? ChatAIActions.showTroubleshootingSubProblem(subProblem.id)
              : ChatAIActions.hideTroubleshootingSubProblem(subProblem.id)
          )
      });
    }

    if (!showIgnored || problemHidden) {
      items.push({
        title: showIgnored ? t('Restore problem') : t('Hide problem'),
        onClick: () =>
          dispatch(
            showIgnored
              ? ChatAIActions.showTroubleshootingIssue(wholeProblem)
              : ChatAIActions.hideTroubleshootingIssue(wholeProblem)
          )
      });
    }

    return (
      <Flex
        alignItems={{ default: 'alignItemsCenter' }}
        spaceItems={{ default: 'spaceItemsNone' }}
        flexWrap={{ default: 'nowrap' }}
        key={rowKey}
      >
        {subProblem && <TroubleshootingFixAction dataTest="troubleshooting-list-fix-with-ai" subProblem={subProblem} />}
        <ActionsColumn items={items} />
      </Flex>
    );
  });

  const emptyState = (): React.ReactNode => {
    if (!scanLoaded && !error) {
      return (
        <Bullseye>
          <Spinner aria-label={t('Loading')} size="xl" />
        </Bullseye>
      );
    }

    if (error) {
      return (
        <EmptyState headingLevel="h5" titleText={t('Unable to load troubleshooting')}>
          <EmptyStateBody>{error}</EmptyStateBody>
        </EmptyState>
      );
    }

    const title =
      showIgnored && ignoredRows.length === 0
        ? t('No ignored findings')
        : issues.length === 0
          ? t('No mesh issues found')
          : activeFilters.filters.length > 0
            ? t('No findings match the selected filters')
            : t('No active findings');
    return <EmptyState headingLevel="h5" titleText={title} />;
  };

  return (
    <>
      <DefaultSecondaryMasthead
        hideNamespaceSelector
        rightToolbar={<Refresh disabled={false} id="troubleshooting-list-refresh" manageURL={true} />}
      />
      <RenderContent>
        <VirtualList
          actions={actions}
          className={listStyle}
          emptyState={emptyState()}
          loaded={loaded}
          refreshInterval={loaded ? refreshInterval : RefreshIntervalManual}
          rows={rows}
          sortBy={{ direction, param: sortParam }}
          type="troubleshooting"
        >
          <StatefulFilters initialFilters={filters} urlFilters={activeFilters}>
            <Switch
              data-test="troubleshooting-list-show-ignored"
              id="troubleshooting-list-show-ignored"
              isChecked={showIgnored}
              label={t('Show ignored only ({{count}})', { count: ignoredRows.length })}
              onChange={(_event, checked) => {
                if (checked) {
                  HistoryManager.setParam(URLParam.SHOW_IGNORED, 'true');
                } else {
                  HistoryManager.deleteParam(URLParam.SHOW_IGNORED);
                }
              }}
            />
          </StatefulFilters>
        </VirtualList>
      </RenderContent>
    </>
  );
};
