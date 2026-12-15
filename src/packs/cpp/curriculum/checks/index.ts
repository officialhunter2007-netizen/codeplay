import firstWordQuestions from './questions.json' with { type: 'json' };
import firstWordBugs from './bugs.json' with { type: 'json' };
import variablesQuestions from './variables.questions.json' with { type: 'json' };
import variablesBugs from './variables.bugs.json' with { type: 'json' };
import inputQuestions from './input.questions.json' with { type: 'json' };
import inputBugs from './input.bugs.json' with { type: 'json' };
import mathQuestions from './math.questions.json' with { type: 'json' };
import mathBugs from './math.bugs.json' with { type: 'json' };
import conditionsQuestions from './conditions.questions.json' with { type: 'json' };
import conditionsBugs from './conditions.bugs.json' with { type: 'json' };
import loopsQuestions from './loops.questions.json' with { type: 'json' };
import loopsBugs from './loops.bugs.json' with { type: 'json' };
import functionsQuestions from './functions.questions.json' with { type: 'json' };
import functionsBugs from './functions.bugs.json' with { type: 'json' };
import arraysQuestions from './arrays.questions.json' with { type: 'json' };
import arraysBugs from './arrays.bugs.json' with { type: 'json' };
import stringsQuestions from './strings.questions.json' with { type: 'json' };
import stringsBugs from './strings.bugs.json' with { type: 'json' };
import charsQuestions from './chars.questions.json' with { type: 'json' };
import charsBugs from './chars.bugs.json' with { type: 'json' };
import randomQuestions from './random.questions.json' with { type: 'json' };
import randomBugs from './random.bugs.json' with { type: 'json' };
import logicQuestions from './logic.questions.json' with { type: 'json' };
import logicBugs from './logic.bugs.json' with { type: 'json' };
import switchQuestions from './switch.questions.json' with { type: 'json' };
import switchBugs from './switch.bugs.json' with { type: 'json' };
import structsQuestions from './structs.questions.json' with { type: 'json' };
import structsBugs from './structs.bugs.json' with { type: 'json' };
import filesQuestions from './files.questions.json' with { type: 'json' };
import filesBugs from './files.bugs.json' with { type: 'json' };
import tryCatchQuestions from './tryCatch.questions.json' with { type: 'json' };
import tryCatchBugs from './tryCatch.bugs.json' with { type: 'json' };
import shapeFunctionsQuestions from './shapeFunctions.questions.json' with { type: 'json' };
import shapeFunctionsBugs from './shapeFunctions.bugs.json' with { type: 'json' };
import referencesQuestions from './references.questions.json' with { type: 'json' };
import referencesBugs from './references.bugs.json' with { type: 'json' };
import pointersQuestions from './pointers.questions.json' with { type: 'json' };
import pointersBugs from './pointers.bugs.json' with { type: 'json' };

export const questionBanks: Record<string, unknown[]> = {
  'first-word': firstWordQuestions,
  variables: variablesQuestions,
  input: inputQuestions,
  math: mathQuestions,
  conditions: conditionsQuestions,
  loops: loopsQuestions,
  functions: functionsQuestions,
  arrays: arraysQuestions,
  strings: stringsQuestions,
  chars: charsQuestions,
  random: randomQuestions,
  logic: logicQuestions,
  switch: switchQuestions,
  structs: structsQuestions,
  files: filesQuestions,
  'try-catch': tryCatchQuestions,
  'shape-functions': shapeFunctionsQuestions,
  references: referencesQuestions,
  pointers: pointersQuestions,
};

export const bugBanks: Record<string, unknown[]> = {
  'first-word': firstWordBugs,
  variables: variablesBugs,
  input: inputBugs,
  math: mathBugs,
  conditions: conditionsBugs,
  loops: loopsBugs,
  functions: functionsBugs,
  arrays: arraysBugs,
  strings: stringsBugs,
  chars: charsBugs,
  random: randomBugs,
  logic: logicBugs,
  switch: switchBugs,
  structs: structsBugs,
  files: filesBugs,
  'try-catch': tryCatchBugs,
  'shape-functions': shapeFunctionsBugs,
  references: referencesBugs,
  pointers: pointersBugs,
};
