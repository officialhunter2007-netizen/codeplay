import constMembersQuestions from './constMembers.questions.json' with { type: 'json' };
import constObjectsQuestions from './constObjects.questions.json' with { type: 'json' };
import copyConstructorQuestions from './copyConstructor.questions.json' with { type: 'json' };
import firstWordQuestions from './questions.json' with { type: 'json' };
import firstWordBugs from './bugs.json' with { type: 'json' };
import variablesQuestions from './variables.questions.json' with { type: 'json' };
import variablesBugs from './variables.bugs.json' with { type: 'json' };
import inputQuestions from './input.questions.json' with { type: 'json' };
import inputBugs from './input.bugs.json' with { type: 'json' };
import mathQuestions from './math.questions.json' with { type: 'json' };
import conditionsQuestions from './conditions.questions.json' with { type: 'json' };
import vectorsQuestions from './vectors.questions.json' with { type: 'json' };
import recordsQuestions from './records.questions.json' with { type: 'json' };
import classesQuestions from './classes.questions.json' with { type: 'json' };
import objectListsQuestions from './objectLists.questions.json' with { type: 'json' };
import constructorsQuestions from './constructors.questions.json' with { type: 'json' };
import initListsQuestions from './initLists.questions.json' with { type: 'json' };
import enumStatesQuestions from './enumStates.questions.json' with { type: 'json' };
import enumStatesBugs from './enumStates.bugs.json' with { type: 'json' };
import savingQuestions from './saving.questions.json' with { type: 'json' };
import textQuestions from './text.questions.json' with { type: 'json' };
import dynamicMemoryQuestions from './dynamicMemory.questions.json' with { type: 'json' };
import passByRefQuestions from './pass-by-ref.questions.json' with { type: 'json' };
import passByRefBugs from './pass-by-ref.bugs.json' with { type: 'json' };
import ptrQuestions from './ptr-basics.questions.json' with { type: 'json' };
import ptrBugs from './ptr-basics.bugs.json' with { type: 'json' };
import pointerArraysQuestions from './pointer-arrays.questions.json' with { type: 'json' };
import pointerArraysBugs from './pointer-arrays.bugs.json' with { type: 'json' };

import { loopsQuestions } from '../../scenes/loopsLesson.js';

import { functionsQuestions } from '../../scenes/functionsLesson.js';

import { arraysQuestions } from '../../scenes/arraysLesson.js';
import staticMembersQuestions from './staticMembers.questions.json' with { type: 'json' };
import staticMembersBugs from './staticMembers.bugs.json' with { type: 'json' };

import pythonInvoiceQuestions from '../../../python/curriculum/invoice.questions.json' with { type: 'json' };

export const questionBanks: Record<string, unknown[]> = {
  'static-members': staticMembersQuestions,
  'python-invoice': pythonInvoiceQuestions,
  'first-word': firstWordQuestions,
  variables: variablesQuestions,
  input: inputQuestions,
  math: mathQuestions,
  conditions: conditionsQuestions,
  vectors: vectorsQuestions,
  records: recordsQuestions,
  text: textQuestions,
  saving: savingQuestions,
  'dynamic-memory': dynamicMemoryQuestions,
  'const-members': constMembersQuestions,
  'const-objects': constObjectsQuestions,
  'copy-constructor': copyConstructorQuestions,
  'pass-by-ref': passByRefQuestions,
  'ptr-basics': ptrQuestions,
  'pointer-arrays': pointerArraysQuestions,
  loops: loopsQuestions,
  functions: functionsQuestions,
  arrays: arraysQuestions,
  classes: classesQuestions,
  'object-lists': objectListsQuestions,
  constructors: constructorsQuestions,
  'init-lists': initListsQuestions,
  'enum-states': enumStatesQuestions,
};

export const bugBanks: Record<string, unknown[]> = {
  'static-members': staticMembersBugs,
  'first-word': firstWordBugs,
  variables: variablesBugs,
  input: inputBugs,
  'pass-by-ref': passByRefBugs,
  'ptr-basics': ptrBugs,
  'pointer-arrays': pointerArraysBugs,
  'enum-states': enumStatesBugs,
};
