/** Offer text as a file download. */
export function saveFile(name: string, text: string, type = "text/plain") {
  const a = document.createElement("a")
  a.href = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}
