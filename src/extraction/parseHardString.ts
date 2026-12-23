
/**
 * 'foo' + bar() + ' is cool' -> `foo${bar()} is cool`
 */
export function stringConcatenationToTemplate(text: string) {
  text = text.trim()
  if (!text.match(/^['"`]/))
    text = `''+${text}`
  if (!text.match(/['"`]$/))
    text = `${text}+''`

  // replace quotes with `\0`
  text = text
    .replace(/([^\\])(['"`])/g, '$1\u0000')
    .replace(/([^\\])(['"`])/g, '$1\u0000')
    .replace(/^(['"`])/g, '\u0000')

  // concatenation
  text = text.replace(/\0\s*\+\s*(.*?)\s*\+\s*\0/g, (full, one) => `$\{${one.trim()}}`)

  // revert back quotes
  text = text.replace(/\0/g, '`')
  return text
}

export function parseHardString(text = '', languageId?: string, isDynamic = false) {
  const trimmed = text.trim().replace(/\s*\r?\n\s*/g, ' ')
  const args: string[] = []
  if (!trimmed)
    return null

  if (languageId === 'dart') {
    const processed = replaceDartInterpolations(trimmed, args)
    return { trimmed, text: processed, args }
  }

  let processed = trimmed

  if (isDynamic && ['vue', 'js'].includes(languageId || ''))
    processed = stringConcatenationToTemplate(processed).slice(1, -1)

  processed = processed.replace(/(?:\{\{(.*?)\}\}|\$\{(.*?)\})/g, (full, content, content2) => {
    args.push((content ?? content2 ?? '').trim())
    return `{${args.length - 1}}`
  })

  return {
    trimmed,
    text: processed,
    args,
  }
}

function replaceDartInterpolations(text: string, args: string[]) {
  let result = ''
  let index = 0

  while (index < text.length) {
    if (text[index] !== '$') {
      result += text[index++]
      continue
    }

    if (text[index + 1] === '{') {
      let cursor = index + 2
      let depth = 1
      let quote = ''
      while (cursor < text.length && depth > 0) {
        const char = text[cursor]
        if (quote) {
          if (char === '\\') cursor += 2
          else {
            if (char === quote) quote = ''
            cursor++
          }
          continue
        }
        if (char === '\'' || char === '"') {
          quote = char
          cursor++
        }
        else if (char === '{') {
          depth++
          cursor++
        }
        else if (char === '}') {
          depth--
          cursor++
        }
        else {
          cursor++
        }
      }
      if (depth === 0) {
        args.push(text.slice(index + 2, cursor - 1).trim())
        result += `{${args.length - 1}}`
        index = cursor
        continue
      }
    }

    const identifier = text.slice(index + 1).match(/^[A-Za-z_$][\w$]*/)?.[0]
    if (identifier) {
      args.push(identifier)
      result += `{${args.length - 1}}`
      index += identifier.length + 1
    }
    else {
      result += text[index++]
    }
  }

  return result
}
