import firstWordQuestions from './questions.json' with { type: 'json' };
import firstWordBugs from './bugs.json' with { type: 'json' };
import variablesQuestions from './variables.questions.json' with { type: 'json' };
import variablesBugs from './variables.bugs.json' with { type: 'json' };
import inputQuestions from './input.questions.json' with { type: 'json' };
import inputBugs from './input.bugs.json' with { type: 'json' };
import vectorsQuestions from './vectors.questions.json' with { type: 'json' };
import recordsQuestions from './records.questions.json' with { type: 'json' };
import classesQuestions from './classes.questions.json' with { type: 'json' };
import objectListsQuestions from './objectLists.questions.json' with { type: 'json' };
import savingQuestions from './saving.questions.json' with { type: 'json' };
import textQuestions from './text.questions.json' with { type: 'json' };

import constructorsQuestions from './constructors.questions.json' with { type: 'json' };

import initListsQuestions from './initLists.questions.json' with { type: 'json' };

export const questionBanks: Record<string, unknown[]> = {
  'first-word': firstWordQuestions,
  variables: variablesQuestions,
  input: inputQuestions,
  vectors: vectorsQuestions,
  records: recordsQuestions,
  constructors: constructorsQuestions,
  'init-lists': initListsQuestions,
  text: textQuestions,
  saving: savingQuestions,
  classes: classesQuestions,
  'object-lists': objectListsQuestions,
};

export const bugBanks: Record<string, unknown[]> = {
  'first-word': firstWordBugs,
  variables: variablesBugs,
  input: inputBugs,
};
