import { Button, Popover } from '@patternfly/react-core';
import { Td } from '@patternfly/react-table';
import { KialiLink } from 'components/Link/KialiLink';
import { PFBadge, PFBadges } from 'components/Pf/PfBadges';
import type { Resource, ResourceType } from 'components/VirtualList/Config';
import { KialiIcon } from 'config/KialiIcon';
import { homeCluster } from 'config/ServerConfig';
import { useKialiSelector } from 'hooks/redux';
import { kialiStyle } from 'styles/StyleUtils';
import { PFSpacer } from 'styles/PfSpacer';
import type { TroubleshootingIssue, TroubleshootingSubProblem } from 'types/Chatbot';
import { t, t as translate } from 'utils/I18nUtils';
import { getNamespaceDetailUrl } from 'utils/NamespaceUtils';
import type { ParsedTroubleshootingTarget } from './partitionTroubleshooting';
import { isRedundantSubProblemImpact, parseTroubleshootingTarget } from './partitionTroubleshooting';
import { getTroubleshootingIssueLinks, getTroubleshootingResourceLink } from './troubleshootingResourceLink';
import { TroubleshootingLink } from './TroubleshootingLink';

export type TroubleshootingListItem = {
  issue: TroubleshootingIssue;
  name: string;
  rowKey: string;
  subProblem?: TroubleshootingSubProblem;
  target?: ParsedTroubleshootingTarget;
};

export const toTroubleshootingListItems = (issues: TroubleshootingIssue[]): TroubleshootingListItem[] =>
  issues.flatMap(issue => {
    if (issue.subProblems.length === 0) {
      return [{ issue, name: '', rowKey: `troubleshooting-${issue.id}` }];
    }

    return issue.subProblems.map(subProblem => {
      const target = parseTroubleshootingTarget(subProblem);
      return { issue, name: target.name, rowKey: `troubleshooting-${issue.id}/${subProblem.id}`, subProblem, target };
    });
  });

export const troubleshootingCategoryLabels = (t: (key: string) => string = translate): Record<string, string> => ({
  connectivity: t('Connectivity'),
  control_plane: t('Control plane'),
  data_plane: t('Data plane'),
  istio_objects: t('Istio Objects'),
  observability_stack: t('Observability'),
  security: t('Security'),
  traffic: t('Traffic')
});

export const troubleshootingSeverityLabels = (t: (key: string) => string = translate): Record<string, string> => ({
  critical: t('Critical'),
  warning: t('Warning')
});

const problemCellStyle = kialiStyle({
  $nest: {
    '&&': { whiteSpace: 'normal', minWidth: '14rem' }
  }
});

const resourceStyle = kialiStyle({ display: 'flex', alignItems: 'center', gap: PFSpacer.xs });

const FindingResource = ({ item }: { item: TroubleshootingListItem }): React.JSX.Element => {
  const duration = useKialiSelector(state => state.userSettings.duration);
  const refresh = useKialiSelector(state => state.userSettings.refreshInterval);
  const { issue, subProblem, target } = item;
  const link =
    subProblem && target
      ? getTroubleshootingResourceLink(subProblem, target, { duration, refresh })
      : getTroubleshootingIssueLinks(issue, { duration, refresh })[0];
  const badge = target?.badgeKey ? PFBadges[target.badgeKey] : undefined;

  return (
    <span className={resourceStyle}>
      {badge && <PFBadge badge={badge} size="sm" />}
      {link ? (
        <TroubleshootingLink dataTest={link.dataTest} to={link.to}>
          {item.name || link.label}
        </TroubleshootingLink>
      ) : (
        item.name || '—'
      )}
    </span>
  );
};

const FindingDetails = ({ subProblem }: { subProblem: TroubleshootingSubProblem }): React.JSX.Element => {
  const impact = isRedundantSubProblemImpact(subProblem) ? undefined : subProblem.impact;
  const checks = subProblem.checks ?? [];

  return (
    <Popover
      aria-label={t('Finding details')}
      bodyContent={
        <div>
          <p>{subProblem.issue}</p>
          {impact && <p>{impact}</p>}
          {checks.length > 0 && (
            <ul>
              {checks.map(check => (
                <li key={`${check.code}-${check.path ?? ''}-${check.message}`}>
                  {`[${check.code}] ${check.message}${check.path ? ` (${check.path})` : ''}`}
                </li>
              ))}
            </ul>
          )}
        </div>
      }
      headerContent={t('Finding details')}
    >
      <Button data-test="troubleshooting-list-details" isInline variant="link">
        {t('Details')}
      </Button>
    </Popover>
  );
};

const renderSeverity = (item: TroubleshootingListItem): React.JSX.Element => {
  const severity = item.subProblem?.severity;
  const label = troubleshootingSeverityLabels()[severity ?? ''] ?? severity ?? t('Unknown');

  return (
    <Td dataLabel={t('Severity')}>
      <span className={resourceStyle}>
        {severity === 'critical' && <KialiIcon.ExclamationCircle status="danger" />}
        {severity === 'warning' && <KialiIcon.ExclamationTriangle status="warning" />}
        {label}
      </span>
    </Td>
  );
};

const columns: ResourceType<TroubleshootingListItem>[] = [
  {
    name: 'Severity',
    param: 'severity',
    renderer: renderSeverity,
    sortable: true,
    title: 'Severity',
    width: 10
  },
  {
    name: 'Category',
    param: 'category',
    renderer: item => (
      <Td dataLabel={t('Category')}>{troubleshootingCategoryLabels()[item.issue.category] ?? item.issue.category}</Td>
    ),
    sortable: true,
    title: 'Category',
    width: 10
  },
  {
    name: 'Namespace',
    param: 'ns',
    renderer: item => (
      <Td dataLabel={t('Namespace')}>
        {item.target?.namespace ? (
          <KialiLink
            dataTest="troubleshooting-list-namespace-link"
            to={getNamespaceDetailUrl({ cluster: homeCluster?.name, name: item.target.namespace })}
          >
            {item.target.namespace}
          </KialiLink>
        ) : (
          '—'
        )}
      </Td>
    ),
    sortable: true,
    title: 'Namespace',
    width: 15
  },
  {
    name: 'Resource',
    param: 'resource',
    renderer: item => (
      <Td dataLabel={t('Resource')}>
        <FindingResource item={item} />
      </Td>
    ),
    sortable: true,
    title: 'Resource'
  },
  {
    name: 'Problem',
    param: 'problem',
    renderer: ({ issue, subProblem }: TroubleshootingListItem): React.JSX.Element => {
      return (
        <Td className={problemCellStyle} dataLabel={t('Problem')}>
          <strong title={subProblem ? issue.description : undefined}>{issue.problem}</strong>
          {subProblem ? (
            <div>
              <FindingDetails subProblem={subProblem} />
            </div>
          ) : (
            issue.description && issue.description !== issue.problem && <div>{issue.description}</div>
          )}
        </Td>
      );
    },
    sortable: true,
    title: 'Problem',
    width: 45
  }
];

export const troubleshootingListResource: Resource = { columns, name: 'troubleshooting' };
