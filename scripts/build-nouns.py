"""
Build assets/data/nouns.txt for the N+7 method from WordNet 3.0.

Keeps single, lower-case alphabetic words of 3+ letters that
  - appear as a noun at least once in WordNet's sense-tagged corpus (so they are reasonably common), and
  - are used as nouns at least half as often as as verbs, adjectives and adverbs combined, and
  - are not common function words (modals, pronouns, months that double as verbs…).
Usage: python3 build-nouns.py <wordnet dict dir> <out file>
"""
import re, sys
d, out = sys.argv[1], sys.argv[2]

def tagged(pos):
    counts = {}
    for line in open(f"{d}/index.{pos}", encoding="latin-1"):
        if line.startswith("  "): continue
        f = line.split()
        lemma, p_cnt = f[0], int(f[3])
        tag = int(f[5 + p_cnt])
        counts[lemma] = tag
    return counts

noun = tagged("noun"); other = {}
for pos in ("verb", "adj", "adv"):
    for k, v in tagged(pos).items(): other[k] = other.get(k, 0) + v
STOP = set("""may might must can will shall would could should ought need dare one ones all any each both few many much more most none some such own same other another
him her his hers its our ours their theirs them they this that these those what which who whom whose why how when where while here there then than thus
yes nos not nor but and for with from into onto upon about above after again against among around before behind below beneath beside between beyond
during except inside near off out over past since through till toward under until via within without less least like unlike well even ever just only
also very too quite rather still yet now today tonight tomorrow yesterday way ways thing things lot lots bit kind sort type part""".split())
words = sorted(w for w, t in noun.items()
               if t >= 1 and re.fullmatch(r"[a-z]{3,}", w) and w not in STOP and t * 2 >= other.get(w, 0))
open(out, "w").write("\n".join(words) + "\n")
print(len(words), "nouns")
