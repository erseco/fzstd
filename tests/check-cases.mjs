// Shared by Node, Bun, Deno, and real browser engines. No runtime-specific APIs.
export function checkCases(decoder, cases) {
  const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const eq = (a, b, label) => {
    if (a.length !== b.length) throw Error(label + ': length ' + a.length + ' != ' + b.length);
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) throw Error(label + ': mismatch at ' + i);
  };
  let passed = 0;
  for (const c of cases) {
    const input = bytes(c.compressed), expected = bytes(c.raw), dictionary = c.dictionary ? bytes(c.dictionary) : undefined;
    eq(decoder.decompress(input, undefined, dictionary), expected, c.name + '/one-shot'); passed++;
    const out = new Uint8Array(expected.length);
    const actual = decoder.decompress(input, out, dictionary);
    if (actual !== out) throw Error(c.name + ': output buffer identity');
    eq(out, expected, c.name + '/buffer'); passed++;
    if (c.name === 'trained-dictionary') {
      const wrong = dictionary.slice(); wrong[4] ^= 1;
      for (const bad of [undefined, wrong]) {
        let rejected = false;
        try { decoder.decompress(input, undefined, bad); }
        catch (e) { rejected = e.code === decoder.ZstdErrorCode.WrongDictionary; }
        if (!rejected) throw Error(c.name + ': missing or incorrect dictionary accepted');
        passed++;
      }
    }
    // Use fixed-size input chunks to cover both split headers and split blocks.
    for (const size of [17, 4096, 65536]) {
      const output = new Uint8Array(expected.length);
      let offset = 0, final = false;
      const stream = new decoder.Decompress((chunk, last) => {
        output.set(chunk, offset); offset += chunk.length; final ||= !!last;
      });
      if (dictionary) stream.loadDictionary(dictionary);
      for (let i = 0; i < input.length; i += size) stream.push(input.subarray(i, i + size), i + size >= input.length);
      if (!final || offset !== output.length) throw Error(c.name + '/stream: incomplete output');
      eq(output, expected, c.name + '/stream/' + size); passed++;
    }
  }
  return passed;
}
