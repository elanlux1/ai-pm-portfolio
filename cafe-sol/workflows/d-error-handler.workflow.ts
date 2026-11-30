import { workflow, node, trigger, sticky, placeholder, expr } from '@n8n/workflow-sdk';

const errorTrigger = trigger({
  type: 'n8n-nodes-base.errorTrigger',
  version: 1,
  config: { name: 'When Review Radar Fails', position: [0, 0] },
  output: [{ execution: { id: '12', url: 'https://example.n8n.cloud/execution/12', lastNodeExecuted: 'Get Mock Reviews', error: { message: 'Something broke' }, mode: 'trigger' }, workflow: { id: 'abc', name: 'Café Sol · Review Radar · Ingest & classify' } }]
});

const emailOperator = node({
  type: 'n8n-nodes-base.gmail',
  version: 2.2,
  config: {
    name: 'Email Operator',
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 5000,
    parameters: {
      resource: 'message',
      operation: 'send',
      sendTo: placeholder('Operator email address (Awunti)'),
      subject: expr('Café Sol Review Radar failed: {{ $json.workflow.name }}'),
      emailType: 'html',
      message: expr('<p>A Review Radar run stopped with an error. Reviews are not lost: anything not yet logged is picked up again on the next poll.</p><p><b>Workflow:</b> {{ $json.workflow.name }}<br><b>Failed at node:</b> {{ $json.execution.lastNodeExecuted }}<br><b>Error:</b> {{ $json.execution.error.message }}<br><b>Mode:</b> {{ $json.execution.mode }}</p><p><a href="{{ $json.execution.url }}">Open the failed execution</a></p>'),
      options: { appendAttribution: false }
    },
    credentials: { gmailOAuth2: { id: 'YOUR_CREDENTIAL_ID', name: 'Gmail account' } },
    position: [260, 0]
  },
  output: [{ id: 'm1' }]
});

const note = sticky('## Café Sol · Error handler (D)\nRuns when the Ingest & classify workflow fails as a whole (production runs only).\nPer-step fallbacks live inside that workflow: Gemini retry -> email Laura; Telegram 4 attempts -> email Laura.\nThis one tells the operator (Awunti), not Laura.', [], { color: 3, position: [-40, -260], width: 440, height: 220 });

export default workflow('cafe-sol-error', 'Café Sol · Review Radar · Error handler')
  .add(errorTrigger)
  .to(emailOperator)
  .add(note);
