import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateMarks, validateAssessmentMarks } from '../src/marksCalculator.js';

const marks = (midSemester1, endSemester1, midSemester2) => ({
  midSemester1,
  endSemester1,
  midSemester2
});

test('calculates the example marks and rounds required marks upward safely', () => {
  const result = calculateMarks(marks(65, 70, 60));
  assert.equal(result.valid, true);
  assert.equal(result.completedWeightedMarks, 46);
  assert.equal(result.remainingContribution, 30);
  assert.deepEqual(result.targets.map(({ status, requiredMark, minimumWholeMark }) => ({ status, requiredMark, minimumWholeMark })), [
    { status: 'achievable', requiredMark: 13.34, minimumWholeMark: 14 },
    { status: 'achievable', requiredMark: 96.67, minimumWholeMark: 97 }
  ]);
  assert.equal(result.projections[0].annualGrade, 61);
  assert.equal(result.projections.at(-1).annualGrade, 76);
});

test('treats a required End Semester 2 mark of exactly 100 as achievable', () => {
  const result = calculateMarks(marks(100, 0, 0));
  assert.equal(result.targets[0].requiredMark, 100);
  assert.equal(result.targets[0].minimumWholeMark, 100);
  assert.equal(result.targets[0].status, 'achievable');
});

test('marks targets above 100 as mathematically impossible', () => {
  const result = calculateMarks(marks(0, 0, 0));
  assert.equal(result.completedWeightedMarks, 0);
  assert.equal(result.targets[0].status, 'impossible');
  assert.equal(result.targets[1].status, 'impossible');
  assert.equal(result.targets[0].requiredMark, null);
});

test('reports a pass as secured when completed assessments already contribute 50 points', () => {
  const result = calculateMarks(marks(100, 100, 0));
  assert.equal(result.completedWeightedMarks, 50);
  assert.equal(result.targets[0].status, 'secured');
  assert.equal(result.targets[0].requiredMark, null);
});

test('rejects missing, nonnumeric, negative, and above-100 marks', () => {
  assert.equal(calculateMarks(marks(0, 0, 0)).valid, true);
  assert.deepEqual(validateAssessmentMarks(marks('', 50, 50)), {
    midSemester1: 'Enter your mid semester 1 mark.'
  });
  assert.equal(validateAssessmentMarks(marks('abc', 50, 50)).midSemester1, 'Enter a valid number.');
  assert.equal(validateAssessmentMarks(marks(-1, 50, 50)).midSemester1, 'Enter a mark from 0 to 100.');
  assert.equal(validateAssessmentMarks(marks(101, 50, 50)).midSemester1, 'Enter a mark from 0 to 100.');
});
