import type { Dimension, Question } from "./data";

const q = (id: string, dimension: Dimension, label: string, test: string, tip: string): Question => ({ id, dimension, label, test, tip });
/** Questions that more than one scenario asks. `test` goes to the judge word for word. */
export const BANK = {
  direct: q("direct", "relevance", "Did you answer the question asked?", "Does the reply answer what was just asked?", "Answer in your first sentence, then explain."),
  clear: q("clear", "clarity", "Was it easy to follow?", "Is every sentence short enough to follow in one hearing, at about 22 words or fewer?", "Keep one idea in each sentence. Stop, then start the next."),
  polite: q("polite", "professional", "Was it professional?", "Is the reply free of insults and blame aimed at a person?", "Describe the problem, not the person."),
  example: q("example", "specificity", "Did you give an example?", "Does the reply contain a concrete example, name, figure or event?", "Name one real case: a person, a day, or a thing you did."),
  why: q("why", "reasoning", "Did you say why?", "Does the reply give a reason for what it says?", "Add “because”, and finish the sentence."),
  heard: q("heard", "professional", "Did you show you heard them?", "Does the reply acknowledge what the other person just said or asked for?", "Say their point back in a few words before you make yours."),
  ask: q("ask", "relevance", "Did you ask them something?", "Does the reply ask the other person a question?", "End with one question they can answer."),
  terms: q("terms", "specificity", "Did you say what it would take?", "Does the reply state a cost, a time or a condition?", "Give one number: days, money, or what would have to wait."),
};
export const ask = (...ids: (keyof typeof BANK)[]) => ids.map((id) => BANK[id]);
