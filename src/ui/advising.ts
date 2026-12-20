import { advisorEmail, advisorInvite, advisorPlan, advisorRoom, registrationNote } from '../content/advising';
import { availability, bookVisit, cancelVisit, visitMinutes, visitStatus, type Appointment } from '../game/advising';
import { scheduleReview, weekdays } from '../game/schedule';
import { fmtClock, save } from '../game/state';
import { el } from './dom';

export const visitTime = (v: Appointment) =>
  weekdays[(v.day - 1) % 7] + ' · Day ' + v.day + ' · ' + fmtClock(v.start);

export function advisorMail(body: HTMLElement, calendar: () => void, albert: () => void) {
  const review = scheduleReview();
  const visit = save.advising;
  const button = (text: string, onClick: () => void, className = 'cal-primary') =>
    el('button', { className, text, onClick });
  const back = () => advisorMail(body, calendar, albert);
  const heading = (text: string) => el('h3', { text });
  function slots() {
    body.replaceChildren(button('‹ Email', back), heading('Meet Mr. Rivera'),
      el('p', { text: advisorRoom }), el('small', { text: '45 minutes · Fits around your classes' }));
    let day = 0;
    const times = availability();
    for (const slot of times) {
      if (day !== slot.day) {
        day = slot.day;
        body.append(el('h4', { text: weekdays[(day - 1) % 7] + ' · Day ' + day }));
      }
      body.append(button(fmtClock(slot.start), () => {
        body.replaceChildren(button('‹ Other times', slots), heading('Meet Mr. Rivera'),
          el('p', { text: advisorRoom }), el('b', { text: visitTime(slot) + ' – ' + fmtClock(slot.start + visitMinutes) }),
          button(visit && !visit.note && visitStatus(visit) !== 'Missed' ? 'Confirm new time' : 'Book appointment', () => {
            if (bookVisit(slot)) calendar();
            else slots();
          }));
        body.scrollTop = 0;
      }, 'visit-slot'));
    }
    if (!times.length) body.append(el('p', { text: 'No openings this week. Try again tomorrow.' }));
    body.scrollTop = 0;
  }
  body.replaceChildren(heading('Checking in on your schedule'),
    el('small', { text: 'From · Mr. Rivera, Academic Advising' }),
    el('p', { text: review ? advisorEmail(review) : advisorInvite }));
  if (visit) {
    body.append(button(visitStatus(visit) + ' · ' + visitTime(visit) + ' →', calendar, 'visit-summary'));
    if (visit.note) body.append(el('p', { text: visit.note }));
  }
  const pending = visit && !visit.note && visitStatus(visit) !== 'Missed';
  body.append(button(pending ? 'Reschedule' : 'Schedule appointment', slots));
  if (pending) body.append(button('Cancel appointment', () => {
    body.replaceChildren(heading('Cancel your appointment?'), el('p', { text: visitTime(visit) }),
      button('Keep appointment', back), button('Cancel appointment', () => { cancelVisit(); back(); }, 'cal-secondary'));
  }, 'cal-secondary'));
  if (review) {
    const ask = button('Ask for advice', () => {
      ask.replaceWith(el('p', { text: advisorPlan(review) }), el('small', { text: registrationNote }),
        button('Open Albert', albert));
    }, 'cal-secondary');
    body.append(ask);
  }
  body.scrollTop = 0;
}
