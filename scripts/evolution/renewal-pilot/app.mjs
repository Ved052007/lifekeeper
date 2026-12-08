const $ = selector => document.querySelector(selector);
const query = new URLSearchParams(location.search);
const packet = query.get('packet');
const endpoint = '/api/review?' + query;
const identity = $('#identity');
const status = $('#status');
const selection = $('#change');
const panel = $('#review');
const sideControls = [...document.querySelectorAll('[data-side-control]')];
const controls = [...document.querySelectorAll('.reminder button')];
const formatter = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
const describe = value => formatter.format(new Date(value + 'T00:00:00Z'));
const messages = {
  approved: 'Updated the existing study reminder.',
  corrected: 'Saved your corrected date on the study reminder.',
  deferred: 'Deferred for later review. The saved date is unchanged.',
  rejected: 'Rejected. The saved date is unchanged.',
  undone: 'Restored the previous reminder date.',
};
let state;

function drawPassages(side, citations) {
  const passages = citations.map(citation => {
    const content = $('#passage-template').content.cloneNode(true);
    content.querySelector('.date').textContent = describe(citation.date);
    content.querySelector('mark').textContent = citation.quote;
    const link = content.querySelector('a');
    link.textContent = `${citation.title} · Page ${citation.page}`;
    link.href = `/materials/${packet}/${citation.document}.pdf#page=${citation.page}`;
    return content;
  });
  $(`#${side}-passages`).replaceChildren(...passages);
}

function draw() {
  const { review, reminders, decision } = state;
  identity.textContent = [state.vehicle, state.insurer, state.policyNumber].join(' · ');
  const change = review.after && `${describe(review.before.date)} → ${describe(review.after.date)}`;
  $('#change-summary').textContent = change || 'Conflicting endorsements';
  $('#replacement-label').textContent = change ? 'Replacement deadline' : 'Conflicting deadlines';
  $('[data-side-control="after"]').textContent = change ? 'Replacement passage' : 'Conflicting passages';
  drawPassages('before', [review.before]);
  drawPassages('after', review.alternatives);
  const reminder = reminders.find(item => item.id === review.target.id);
  $('#target-name').textContent = reminder.title;
  $('#saved-date').textContent = describe(reminder.date);
  $('#saved-date').dataset.date = reminder.date;
  $('#preview').textContent = change ? `Proposed reminder change · ${change}` :
    'Both endorsements apply to this vehicle and give different dates. Defer while the controlling deadline is confirmed.';
  const open = ['pending', 'deferred', 'undone'].includes(decision);
  panel.dataset.decision = decision;
  $('#decisions').hidden = !open;
  $('[data-action="approve"]').hidden = !change;
  $('#correction').hidden = !open || !change;
  $('#undo').hidden = decision !== 'approved' && decision !== 'corrected';
  status.textContent = messages[decision] ?? '';
}

function selectChange(selected) {
  selection.setAttribute('aria-expanded', String(selected));
  panel.hidden = !selected;
}

selection.addEventListener('click', () => {
  const selected = panel.hidden;
  selectChange(selected);
  history.replaceState(null, '', location.pathname + location.search + (selected ? '#deadline' : ''));
});
for (const control of sideControls) {
  control.addEventListener('click', () => {
    $('.before-after').dataset.side = control.dataset.sideControl;
    for (const button of sideControls) button.setAttribute('aria-pressed', String(button === control));
  });
}

async function decide(action, date) {
  controls.forEach(control => { control.disabled = true; });
  try {
    const response = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, date, revision: state.revision, reviewId: state.review.id }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    state = result;
    draw();
    status.focus();
  } catch (error) {
    status.textContent = error.message;
    status.focus();
  } finally {
    controls.forEach(control => { control.disabled = false; });
  }
}

for (const button of document.querySelectorAll('[data-action]')) {
  button.addEventListener('click', () => decide(button.dataset.action));
}
$('#correction-form').addEventListener('submit', event => {
  event.preventDefault();
  void decide('correct', $('#correction-date').value);
});

try {
  const response = await fetch(endpoint);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  state = result;
  draw();
  selection.hidden = false;
  selectChange(location.hash === '#deadline');
} catch (error) {
  identity.textContent = error.message;
}
