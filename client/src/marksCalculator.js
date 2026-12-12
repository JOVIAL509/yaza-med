export const ASSESSMENT_WEIGHTS = Object.freeze({
  midSemester1: 0.2,
  endSemester1: 0.3,
  midSemester2: 0.2,
  endSemester2: 0.3
});

export const ASSESSMENT_FIELDS = Object.freeze([
  { name: 'midSemester1', label: 'Mid Semester 1' },
  { name: 'endSemester1', label: 'End Semester 1' },
  { name: 'midSemester2', label: 'Mid Semester 2' }
]);

const TARGETS = Object.freeze([
  { key: 'pass', label: 'Pass', threshold: 50 },
  { key: 'distinction', label: 'Distinction', threshold: 75 }
]);

const PROJECTION_SCORES = Object.freeze([50, 60, 70, 80, 90, 100]);
const EPSILON = 1e-9;

export function validateAssessmentMarks(marks) {
  const errors = {};
  for (const field of ASSESSMENT_FIELDS) {
    const raw = marks?.[field.name];
    if (raw === undefined || raw === null || String(raw).trim() === '') {
      errors[field.name] = `Enter your ${field.label.toLowerCase()} mark.`;
      continue;
    }
    const value = Number(raw);
    if (!Number.isFinite(value)) {
      errors[field.name] = 'Enter a valid number.';
    } else if (value < 0 || value > 100) {
      errors[field.name] = 'Enter a mark from 0 to 100.';
    }
  }
  return errors;
}

function roundUpToHundredth(value) {
  return Math.ceil((value - EPSILON) * 100) / 100;
}

function targetResult(completedWeightedMarks, { key, label, threshold }) {
  if (completedWeightedMarks + EPSILON >= threshold) {
    return { key, label, threshold, status: 'secured', requiredMark: null, minimumWholeMark: null };
  }

  const rawRequiredMark = (threshold - completedWeightedMarks) / ASSESSMENT_WEIGHTS.endSemester2;
  if (rawRequiredMark > 100 + EPSILON) {
    return { key, label, threshold, status: 'impossible', requiredMark: null, minimumWholeMark: null };
  }

  const safeRequiredMark = Math.min(100, rawRequiredMark);
  return {
    key,
    label,
    threshold,
    status: 'achievable',
    requiredMark: roundUpToHundredth(safeRequiredMark),
    minimumWholeMark: Math.ceil(safeRequiredMark - EPSILON)
  };
}

export function calculateMarks(marks) {
  const errors = validateAssessmentMarks(marks);
  if (Object.keys(errors).length) return { valid: false, errors };

  const completedWeightedMarks = ASSESSMENT_FIELDS.reduce((total, field) => (
    total + Number(marks[field.name]) * ASSESSMENT_WEIGHTS[field.name]
  ), 0);

  return {
    valid: true,
    completedWeightedMarks,
    remainingContribution: ASSESSMENT_WEIGHTS.endSemester2 * 100,
    targets: TARGETS.map(target => targetResult(completedWeightedMarks, target)),
    projections: PROJECTION_SCORES.map(endSemester2Mark => ({
      endSemester2Mark,
      annualGrade: completedWeightedMarks + endSemester2Mark * ASSESSMENT_WEIGHTS.endSemester2
    }))
  };
}
