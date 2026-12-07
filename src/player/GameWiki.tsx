import { useEffect, useState, type ReactNode } from 'react'
import index from '../../docs/game-wiki/README.md?raw'
import './game-wiki.css'

const root = '../../docs/'
const home = 'game-wiki/README'
const documents = import.meta.glob<string>(['../../docs/**/*.md', '!../../docs/game-wiki/README.md'], { query: '?raw', import: 'default' })
const pageHash = (page: string) => page === home ? '#wiki' : '#wiki/' + page
const selectedPage = () => location.hash.slice('#wiki/'.length) || home

function documentId(page: string, target: string) {
  const resolved = new URL(target, 'https://wiki.local/docs/' + page + '.md')
  if (resolved.origin !== 'https://wiki.local' || !resolved.pathname.startsWith('/docs/')) return
  const name = resolved.pathname.slice('/docs/'.length)
  if (documents[root + name]) return name.slice(0, -3)
}

const chapters = [{ title: 'Sisällys', id: home }]
for (const match of index.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
  const id = documentId(home, match[2])
  if (id && !chapters.some(chapter => chapter.id === id)) chapters.push({ title: match[1], id })
}

function inline(line: string, page: string): ReactNode[] {
  const tokens = /\[([^\]]+)\]\(([^)]+)\)|`([^`]+)`|\*\*([^*]+)\*\*/g
  const nodes: ReactNode[] = []
  let end = 0
  for (const match of line.matchAll(tokens)) {
    const at = match.index
    nodes.push(line.slice(end, at))
    if (match[1]) {
      const id = documentId(page, match[2])
      const url = id ? pageHash(id) : /^https?:\/\//i.test(match[2]) ? match[2] : undefined
      nodes.push(url ? <a key={at} href={url}>{match[1]}</a> : match[1])
    } else if (match[3]) nodes.push(<code key={at}>{match[3]}</code>)
    else nodes.push(<strong key={at}>{match[4]}</strong>)
    end = at + match[0].length
  }
  nodes.push(line.slice(end))
  return nodes
}

function article(markdown: string, page: string) {
  const blocks = markdown.trim().split(/\r?\n\s*\r?\n/)
  return blocks.map((block, i) => {
    const lines = block.split(/\r?\n/)
    if (block.startsWith('# ')) return <h2 key={i}>{inline(block.slice(2),page)}</h2>
    if (block.startsWith('## ')) return <h3 key={i}>{inline(block.slice(3),page)}</h3>
    if (block.startsWith('### ')) return <h4 key={i}>{inline(block.slice(4),page)}</h4>
    if (block.startsWith('|') && /^\|[\s\-:|]+$/.test(lines[1] ?? '')) {
      const cells = (line: string) => line.replace(/^\||\|$/g,'').split('|').map(cell => cell.trim())
      return <div key={i} className="wiki-table-scroll"><table>
        <thead><tr>{cells(lines[0]).map((cell,j) => <th key={j} scope="col">{inline(cell,page)}</th>)}</tr></thead>
        <tbody>{lines.slice(2).map((line,j) => <tr key={j}>{cells(line).map((cell,k) =>
          <td key={k}>{inline(cell,page)}</td>)}</tr>)}</tbody>
      </table></div>
    }
    if (/^(?:\d+\. |[-*] )/.test(block)) {
      const List = /^\d/.test(block) ? 'ol' : 'ul'
      return <List key={i}>{lines.map((line,j) => <li key={j}>{inline(line.replace(/^(?:\d+\. |[-*] )/,''),page)}</li>)}</List>
    }
    return <p key={i}>{inline(block,page)}</p>
  })
}

export default function GameWiki() {
  const [page,setPage] = useState(selectedPage)
  const [chapter,setChapter] = useState({ id: home, markdown: index })
  const [failed,setFailed] = useState(false)
  useEffect(() => {
    const update = () => setPage(selectedPage())
    window.addEventListener('hashchange',update)
    return () => window.removeEventListener('hashchange',update)
  },[])
  useEffect(() => {
    let active = true
    setFailed(false)
    if (page === home) setChapter({ id: page, markdown: index })
    else {
      const load = documents[root + page + '.md']
      if (!load) setFailed(true)
      else load().then(markdown => { if (active) setChapter({ id: page, markdown }) })
        .catch(() => { if (active) setFailed(true) })
    }
    return () => { active = false }
  },[page])
  return <section className="game-wiki" aria-label="Peliwiki">
    <nav aria-label="Peliwikin luvut">{chapters.map(({title,id}) =>
      <a key={id} href={pageHash(id)} aria-current={page === id ? 'page' : undefined}>{title}</a>)}</nav>
    <article aria-live="polite">
      {failed ? <p>Lukua ei voitu avata. <a href="#wiki">Palaa sisällykseen</a></p> :
        chapter.id === page ? article(chapter.markdown,page) : <p>Ladataan lukua.</p>}
    </article>
  </section>
}
