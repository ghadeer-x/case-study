/** Session-local continuations expose an opaque key and bind the offset to the entire authorized request. @module */

export function continuations(token: () => string) {
  const offsets = new Map<string, { request: string; offset: number }>()
  return <Request extends { cursor?: string }>(input: Request) => {
    const { cursor, ...options } = input
    const request = JSON.stringify(options)
    const saved = cursor && offsets.get(cursor)
    if (cursor !== undefined && (!saved || saved.request !== request)) return
    return {
      offset: saved ? saved.offset : 0,
      next(offset: number) {
        if (offsets.size >= 128) offsets.delete(offsets.keys().next().value!)
        const key = token()
        offsets.set(key, { request, offset })
        return key
      },
    }
  }
}
