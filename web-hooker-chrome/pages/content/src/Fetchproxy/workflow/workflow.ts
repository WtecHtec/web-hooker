import { doClick, doFocus, doInput, doPaste } from './handle';
import { sleep } from './utils';

 async function runWorkflow(steps) {
  for (const step of steps) {
    if (step.delay) await sleep(step.delay);

    switch (step.type) {
      case 'focus':
        await doFocus(step);
        break;
      case 'input':
        await doInput(step);
        break;
      case 'click':
        await doClick(step);
        break;
      case 'paste':
        await doPaste(step);
        break;

      case 'refresh':
        location.reload();
        return;
      case 'goto':
        location.href = step.url;
        return;
    }
  }
}

export default runWorkflow