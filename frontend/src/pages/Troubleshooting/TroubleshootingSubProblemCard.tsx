import { Button, Card, CardBody, CardHeader, CardTitle, Label, Tooltip } from '@patternfly/react-core';
import { EyeIcon, EyeSlashIcon } from '@patternfly/react-icons';
import * as React from 'react';
import { ChatAIActions } from 'actions/ChatAIActions';
import { PFBadge, PFBadges } from 'components/Pf/PfBadges';
import { KialiIcon } from 'config/KialiIcon';
import { useKialiDispatch, useKialiSelector } from 'hooks/redux';
import { kialiStyle } from 'styles/StyleUtils';
import { PFSpacer } from 'styles/PfSpacer';
import { PFFontSize, PFFontWeight } from 'styles/PfTypography';
import type { TroubleshootingSubProblem } from 'types/Chatbot';
import { t } from 'utils/I18nUtils';
import {
  cleanSubProblemIssueText,
  isRedundantSubProblemImpact,
  parseTroubleshootingTarget
} from './partitionTroubleshooting';
import { TroubleshootingFixAction } from './TroubleshootingFixAction';
import { TroubleshootingLink } from './TroubleshootingLink';
import { getTroubleshootingResourceLink } from './troubleshootingResourceLink';

const headerStyle = kialiStyle({
  alignItems: 'center',
  display: 'flex',
  flexWrap: 'wrap',
  gap: PFSpacer.sm
});

const headerActionsStyle = kialiStyle({
  alignItems: 'center',
  display: 'flex',
  flexWrap: 'wrap',
  gap: PFSpacer.xs
});

const resourceNameStyle = kialiStyle({
  fontWeight: PFFontWeight.BodyBold
});

const issueSummaryStyle = kialiStyle({
  color: 'var(--pf-t--global--text--color--subtle)',
  fontWeight: 'normal'
});

const impactRowStyle = kialiStyle({
  alignItems: 'center',
  color: 'var(--pf-t--global--text--color--subtle)',
  display: 'flex',
  flexWrap: 'wrap',
  fontSize: PFFontSize.small,
  gap: PFSpacer.sm
});

const checksStyle = kialiStyle({
  display: 'flex',
  flexDirection: 'column',
  gap: PFSpacer.xs
});

const checkRowStyle = kialiStyle({
  alignItems: 'center',
  display: 'flex',
  flexWrap: 'wrap',
  gap: PFSpacer.sm
});

const checkInfoStyle = kialiStyle({
  alignItems: 'center',
  display: 'flex',
  flexWrap: 'wrap',
  gap: PFSpacer.sm
});

const checkCodeStyle = kialiStyle({
  fontWeight: PFFontWeight.BodyBold
});

const checkPathStyle = kialiStyle({
  color: 'var(--pf-t--global--text--color--subtle)',
  fontSize: PFFontSize.small
});

const severityIcon = (severity?: string): React.ReactNode => {
  switch (severity) {
    case 'critical':
      return <KialiIcon.ExclamationCircle status="danger" />;
    case 'warning':
      return <KialiIcon.ExclamationTriangle status="warning" />;
    default:
      return <KialiIcon.Info status="info" />;
  }
};

export const TroubleshootingSubProblemCard: React.FC<{ subProblem: TroubleshootingSubProblem }> = ({ subProblem }) => {
  const dispatch = useKialiDispatch();
  const impact = subProblem.impact;

  const duration = useKialiSelector(state => state.userSettings?.duration);
  const hidden = useKialiSelector(state => state.ai.troubleshooting.hiddenSubProblemIds.includes(subProblem.id));
  const refresh = useKialiSelector(state => state.userSettings?.refreshInterval);

  const handleToggleHidden = (): void => {
    dispatch(
      hidden
        ? ChatAIActions.showTroubleshootingSubProblem(subProblem.id)
        : ChatAIActions.hideTroubleshootingSubProblem(subProblem.id)
    );
  };

  const hideLabel = hidden ? t('Show problem') : t('Hide problem');
  const checks = subProblem.checks ?? [];
  const parsedTarget = React.useMemo(() => parseTroubleshootingTarget(subProblem), [subProblem]);
  const cleanIssue = React.useMemo(
    () => cleanSubProblemIssueText(subProblem, parsedTarget),
    [parsedTarget, subProblem]
  );
  const issueWasTruncated = cleanIssue.includes('...') && !subProblem.issue.includes('...');
  const showImpact = Boolean(impact && !isRedundantSubProblemImpact(subProblem));

  const badgeType = parsedTarget.badgeKey ? PFBadges[parsedTarget.badgeKey] : undefined;
  const showNamespaceBadge = Boolean(parsedTarget.namespace && parsedTarget.badgeKey !== 'Namespace');
  const showBody = Boolean(showImpact || checks.length > 0);
  const resourceLink = React.useMemo(
    () => getTroubleshootingResourceLink(subProblem, parsedTarget, { duration, refresh }),
    [duration, parsedTarget, refresh, subProblem]
  );

  return (
    <Card isCompact data-test="ai-troubleshooting-subproblem">
      <CardHeader
        actions={{
          actions: (
            <div className={headerActionsStyle}>
              <TroubleshootingFixAction dataTest="ai-troubleshooting-fix-with-ai" subProblem={subProblem} />
              <Tooltip content={hideLabel}>
                <Button
                  aria-label={hideLabel}
                  data-test={hidden ? 'ai-troubleshooting-show-subproblem' : 'ai-troubleshooting-hide-subproblem'}
                  icon={hidden ? <EyeIcon /> : <EyeSlashIcon />}
                  onClick={handleToggleHidden}
                  variant="plain"
                />
              </Tooltip>
            </div>
          ),
          hasNoOffset: true
        }}
      >
        <CardTitle>
          <div className={headerStyle}>
            <Tooltip content={subProblem.id}>
              <span>{severityIcon(subProblem.severity)}</span>
            </Tooltip>
            {badgeType && <PFBadge badge={badgeType} size="sm" />}
            <span className={resourceNameStyle}>{parsedTarget.name}</span>
            {showNamespaceBadge && (
              <Label color="grey" data-test="ai-troubleshooting-namespace-badge" isCompact>
                {`ns: ${parsedTarget.namespace}`}
              </Label>
            )}
            {cleanIssue &&
              (issueWasTruncated ? (
                <Tooltip content={subProblem.issue}>
                  <span className={issueSummaryStyle}>{`— ${cleanIssue}`}</span>
                </Tooltip>
              ) : (
                <span className={issueSummaryStyle}>{`— ${cleanIssue}`}</span>
              ))}
            {resourceLink && (
              <>
                <span className={issueSummaryStyle} aria-hidden="true">
                  -
                </span>
                <TroubleshootingLink dataTest={resourceLink.dataTest} to={resourceLink.to}>
                  {resourceLink.label}
                </TroubleshootingLink>
              </>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      {showBody && (
        <CardBody>
          {showImpact && (
            <div className={impactRowStyle}>
              <span>{impact}</span>
            </div>
          )}
          {checks.length > 0 && (
            <div className={checksStyle}>
              {checks.map(check => (
                <div
                  className={checkRowStyle}
                  data-test="ai-troubleshooting-check"
                  key={`${check.code}-${check.path ?? ''}-${check.message}`}
                >
                  <div className={checkInfoStyle}>
                    {severityIcon(check.severity)}
                    <span className={checkCodeStyle}>{`[${check.code}]`}</span>
                    <span>{check.message}</span>
                    {check.path && <span className={checkPathStyle}>{`(${check.path})`}</span>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      )}
    </Card>
  );
};
