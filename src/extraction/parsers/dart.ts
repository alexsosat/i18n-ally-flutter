import { DetectionResult } from '~/core/types'
import { DefaultDynamicExtractionsRules, DefaultExtractionRules, ExtractionRule } from '../rules'
import { shouldExtract } from '../shouldExtract'

/** Detect user facing Dart string literals without treating comments as source text. */
export function detect(
  input: string,
  rules: ExtractionRule[] = DefaultExtractionRules,
  dynamicRules: ExtractionRule[] = DefaultDynamicExtractionsRules,
): DetectionResult[] {
  const detections: DetectionResult[] = []
  let index = 0

  while (index < input.length) {
    if (input.startsWith('//', index)) {
      index = skipLineComment(input, index + 2)
      continue
    }
    if (input.startsWith('/*', index)) {
      index = skipBlockComment(input, index + 2)
      continue
    }

    const literal = readLiteral(input, index)
    if (!literal) {
      index++
      continue
    }

    index = literal.end
    const isDynamic = literal.dynamic
    const normalizedForRules = literal.text.replace(/\$([A-Za-z_$][\w$]*)/g, '\${$1}')
    if (!shouldExtract(normalizedForRules, isDynamic ? dynamicRules : rules))
      continue

    detections.push({
      text: literal.text,
      start: literal.start,
      end: literal.end,
      fullText: input.slice(literal.start, literal.end),
      fullStart: literal.start,
      fullEnd: literal.end,
      source: 'dart-string',
      isDynamic,
    })
  }

  return detections
}

function skipLineComment(input: string, index: number) {
  while (index < input.length && input[index] !== '\n' && input[index] !== '\r')
    index++
  return index
}

function skipBlockComment(input: string, index: number) {
  while (index < input.length && !input.startsWith('*/', index))
    index++
  return Math.min(index + 2, input.length)
}

function readLiteral(input: string, start: number) {
  let quoteStart = start
  let raw = false
  if ((input[start] === 'r' || input[start] === 'R') && (input[start + 1] === '\'' || input[start + 1] === '"')) {
    raw = true
    quoteStart++
  }

  const quote = input[quoteStart]
  if (quote !== '\'' && quote !== '"')
    return

  const triple = input.startsWith(quote.repeat(3), quoteStart)
  const delimiter = triple ? quote.repeat(3) : quote
  const contentStart = quoteStart + delimiter.length
  let index = contentStart
  let dynamic = false
  let interpolationDepth = 0
  let interpolationQuote = ''

  while (index < input.length) {
    const char = input[index]

    if (interpolationDepth > 0) {
      if (interpolationQuote) {
        if (char === '\\') index += 2
        else {
          if (char === interpolationQuote) interpolationQuote = ''
          index++
        }
        continue
      }
      if (char === '\'' || char === '"') {
        interpolationQuote = char
        index++
        continue
      }
      if (input.startsWith('//', index)) {
        index = skipLineComment(input, index + 2)
        continue
      }
      if (input.startsWith('/*', index)) {
        index = skipBlockComment(input, index + 2)
        continue
      }
      if (char === '{') interpolationDepth++
      else if (char === '}') interpolationDepth--
      index++
      continue
    }

    if (!raw && char === '\\') {
      index += 2
      continue
    }
    if (!raw && char === '$') {
      if (input[index + 1] === '{') {
        dynamic = true
        interpolationDepth = 1
        index += 2
        continue
      }
      if (/[A-Za-z_$]/.test(input[index + 1] || '')) {
        dynamic = true
        index += 2
        while (/[A-Za-z0-9_$]/.test(input[index] || '')) index++
        continue
      }
    }
    if (input.startsWith(delimiter, index)) {
      const end = index + delimiter.length
      return {
        start,
        end,
        text: input.slice(contentStart, index),
        dynamic,
      }
    }
    if (!triple && (char === '\n' || char === '\r'))
      return { start, end: index, text: input.slice(contentStart, index), dynamic }
    index++
  }

  return { start, end: input.length, text: input.slice(contentStart), dynamic }
}
