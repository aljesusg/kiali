import type * as React from 'react';
import { InteractAI } from 'components/Ai/InteractAI';
import { useAIInteraction } from 'hooks/aiInteraction';
import type { TroubleshootingSubProblem } from 'types/Chatbot';
import { t } from 'utils/I18nUtils';

type Props = {
  dataTest: string;
  subProblem: TroubleshootingSubProblem;
};

export const TroubleshootingFixAction: React.FC<Props> = ({ dataTest, subProblem }) => {
  const { canSendPrompt, chatAllowed, chatEnabled } = useAIInteraction();
  const action = subProblem.suggestedActions?.find(action => action.type === 'Analyze' || action.type === 'Question');
  const suggestion = action?.prompt || subProblem.suggestedPrompt || '';
  const context = `Context: User is troubleshooting ${subProblem.target}. Issue: ${subProblem.issue}. Impact: ${subProblem.impact}.`;
  const prompt = action || suggestion ? `${context}\n\n${suggestion}` : '';

  return (
    <InteractAI
      dataTest={dataTest}
      description={subProblem.target}
      disabled={!canSendPrompt(prompt)}
      mode="troubleshoot"
      problem={`[${subProblem.id}] ${subProblem.issue}`}
      prompt={prompt}
      tooltip={chatAllowed ? t('Fix it with AI') : t('Chatbot is not allowed for this user')}
      visible={chatEnabled}
    />
  );
};
