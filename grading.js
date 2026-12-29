import { workshops } from './workshops.js';
import { caliperVariants, updateCaliper } from './caliper.js';

export const assessmentVersion = workshop => workshop.id === 'quality' ? 2 : 1;
export const readyStatus = 'Ready for supervised practical assessment';
export const practiceStatus = 'Needs targeted practice';

export function gradeAttempt(module, variant, responses) {
  const workshop = workshops.find(item => item.id === module);
  if (!workshop || ![0, 1].includes(variant) ||
      !Array.isArray(responses) || responses.length !== workshop.steps.length) return null;
  let captured;
  const log = workshop.steps.map((step, index) => {
    const value = responses[index];
    let correct = value === (step.part ?? step.answer);
    let evidence;
    if (step.type === 'measurement') {
      if (!Number.isFinite(value?.position) || Math.abs(value.position) > 1.65 ||
          !Number.isFinite(value.opening) || value.opening < 15 || value.opening > 45) return null;
      captured = updateCaliper(variant, value.position, value.opening);
      if (!captured.contact) return null;
      correct = captured.feature === 'journal';
      evidence = `${captured.opening.toFixed(2)} mm · ${workshop.parts[captured.feature][0]}`;
    } else if (step.type === 'disposition') {
      if (!captured || !Number.isInteger(value) || !step.options[value]) return null;
      const { minimum, maximum } = caliperVariants[variant];
      correct = value === (captured.opening >= minimum && captured.opening <= maximum ? 0 : 2);
      evidence = step.options[value];
    } else if (step.part ? !Object.hasOwn(workshop.parts, value) : !Number.isInteger(value) || !step.options[value]) {
      return null;
    }
    return { index, skill: step.skill, correct, critical: !!step.critical, evidence };
  });
  if (log.some(item => !item)) return null;
  const score = Math.round(100 * log.filter(item => item.correct).length / log.length);
  const status = score >= 80 && !log.some(item => item.critical && !item.correct) ? readyStatus : practiceStatus;
  return { module, version: assessmentVersion(workshop), score, status, log };
}
