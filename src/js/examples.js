/**
 * Sample texts for the "Try an example" menu. All are in the public domain
 * (first published before 1929). `mode` optionally switches to the method
 * the example shows off best, and `values` its slider settings. Text with `---` lines loads as separate source
 * cards, named by `sourceNames`.
 */
export const EXAMPLES = [
    {
        id: 'genesis',
        title: 'Genesis 1:1–5',
        note: 'King James Version · great for Words',
        mode: 'markov',
        text: `In the beginning God created the heaven and the earth. And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters. And God said, Let there be light: and there was light. And God saw the light, that it was good: and God divided the light from the darkness. And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.`,
    },
    {
        id: 'sonnet-18',
        title: 'Sonnet 18',
        note: 'William Shakespeare, 1609',
        mode: 'line-shuffle',
        text: `Shall I compare thee to a summer’s day?
Thou art more lovely and more temperate:
Rough winds do shake the darling buds of May,
And summer’s lease hath all too short a date;
Sometime too hot the eye of heaven shines,
And often is his gold complexion dimm'd;
And every fair from fair sometime declines,
By chance or nature’s changing course untrimm'd;
But thy eternal summer shall not fade,
Nor lose possession of that fair thou ow’st;
Nor shall death brag thou wander’st in his shade,
When in eternal lines to time thou grow’st:
So long as men can breathe or eyes can see,
So long lives this and this gives life to thee.`,
    },
    {
        id: 'pride',
        title: 'Pride and Prejudice',
        note: 'Jane Austen, 1813 · opening',
        mode: 'char-ngram',
        text: `It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife.

However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters.

“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”

Mr. Bennet replied that he had not.

“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.”

Mr. Bennet made no answer.

“Do you not want to know who has taken it?” cried his wife impatiently.

“You want to tell me, and I have no objection to hearing it.”

This was invitation enough.`,
    },
    {
        id: 'cento-pair',
        title: 'Fog + Hope',
        note: 'Sandburg & Dickinson · two sources, for Cento or Fold-in',
        mode: 'cento',
        sourceNames: ['Fog', 'Hope'],
        text: `The fog comes
on little cat feet.
It sits looking
over harbor and city
on silent haunches
and then moves on.
---
“Hope” is the thing with feathers –
That perches in the soul –
And sings the tune without the words –
And never stops – at all –
And sweetest – in the Gale – is heard –
And sore must be the storm –
That could abash the little Bird
That kept so many warm –`,
    },
    {
        id: 'blend',
        title: 'Genesis + Austen',
        note: 'Two styles, weighted · for Words',
        mode: 'markov',
        // Memory 1 lets the chain cross between sources often (about 5 times in 80 words; at 2, about once).
        values: { n: 1, length: 80 },
        sourceNames: ['Genesis', 'Austen'],
        text: `In the beginning God created the heaven and the earth. And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters. And God said, Let there be light: and there was light. And God saw the light, that it was good: and God divided the light from the darkness. And God called the light Day, and the darkness he called Night. And the evening and the morning were the first day.
---
It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered as the rightful property of some one or other of their daughters. “My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?” Mr. Bennet replied that he had not.`,
    },
];
