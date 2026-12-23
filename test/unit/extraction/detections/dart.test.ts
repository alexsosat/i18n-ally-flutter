import { expect } from 'chai'
import { extractionsParsers } from '../../../../src/extraction'
import { parseHardString } from '../../../../src/extraction/parseHardString'

describe('detections - dart', () => {
  it('detects user facing Dart string forms and skips comments', () => {
    const source = [
      "final title = 'Welcome home';",
      'final raw = r"A raw string";',
      "final multiline = '''This is a longer\nmessage''';",
      "final greeting = 'Hello $name, you have ${items.length} items';",
      '// final ignored = "This should not be detected";',
      '/* final ignoredToo = \'Neither should this\'; */',
    ].join('\n')

    const result = extractionsParsers.dart.detect(source)
    expect(result.map(item => item.text)).to.deep.equal([
      'Welcome home',
      'A raw string',
      'This is a longer\nmessage',
      'Hello $name, you have ${items.length} items',
    ])
    expect(result[3].isDynamic).to.equal(true)
    expect(source.slice(result[3].start, result[3].end)).to.equal("'Hello $name, you have ${items.length} items'")
  })

  it('keeps Dart interpolation expressions as extraction arguments', () => {
    const parsed = parseHardString("Hello $name, you have ${items.length} items and ${format({'count': items.length})}", 'dart', true)
    expect(parsed?.text).to.equal('Hello {0}, you have {1} items and {2}')
    expect(parsed?.args).to.deep.equal(['name', 'items.length', "format({'count': items.length})"])
  })

  it('continues to reject non user facing strings', () => {
    const result = extractionsParsers.dart.detect("final key = 'lowercase_key'; final count = '12345';")
    expect(result).to.deep.equal([])
  })
})
