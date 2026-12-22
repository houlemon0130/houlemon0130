import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const levels = [
  [
    '#########',
    '#   #   #',
    '# .   . #',
    '# $ # $ #',
    '#   @   #',
    '##     ##',
    '#########',
  ],
  [
    '########',
    '# .    #',
    '#   $  #',
    '###  ###',
    '#  $   #',
    '# @  . #',
    '########',
  ],
  [
    '  #####  ',
    '###   ###',
    '# . $ . #',
    '# # $ # #',
    '#   @   #',
    '### $ ###',
    '  #  .#  ',
    '  #####  ',
  ],
  [
    '#########',
    '#  . .  #',
    '#  # #  #',
    '# $   $ #',
    '#   $   #',
    '### @ ###',
    '  ##.##  ',
    '   ###   ',
  ],
  [
    '#########',
    '#   #  .#',
    '# $   $ #',
    '## # #  #',
    '#  *  $ #',
    '# @ #   #',
    '#.    #.#',
    '#########',
  ],
  [
    '  ######  ',
    '###    ###',
    '#   ##   #',
    '# $    $ #',
    '## $## $ #',
    '#  @     #',
    '# # ....##',
    '##########',
  ],
]
const directions = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] }
const arrows = Object.keys(directions)
const actions = [...arrows, 'undo', 'reset', 'next', 'prev']
const owner = 'houlemon0130'
const login = value => String(value ?? '').replace(/[^a-zA-Z0-9-]/g, '').slice(0,39) || owner

function board(level) {
  const rows = levels[level-1]
  const width = rows[0].length
  const cells = rows.join('').split('')
  const find = chars => cells.flatMap((c,i) => chars.includes(c) ? [i] : [])
  const players = find('@+'), crates = find('$*'), goals = find('.*+')
  if (!width || width > 11 || rows.length > 9 || rows.some(r => r.length !== width || /[^# .$@*+]/.test(r))
      || players.length !== 1 || !crates.length || crates.length !== goals.length)
    throw Error('Invalid level ' + level)
  const floor = new Set(players)
  for (const i of floor) {
    if (!i || i%width === 0 || i%width === width-1 || i < width || i >= cells.length-width)
      throw Error('Open boundary in level ' + level)
    for (const j of [i-1,i+1,i-width,i+width]) if (cells[j] !== '#') floor.add(j)
  }
  if (![...crates,...goals].every(i => floor.has(i))) throw Error('Disconnected level ' + level)
  return { width, cells, floor, goals, start: { player: players[0], crates, facing: 'down', moves: 0, pushes: 0 } }
}
const filled = (b,s) => s.crates.filter(i => b.goals.includes(i)).length
const won = (b,s) => filled(b,s) === b.goals.length
function step(b,s,dir) {
  const [dx,dy] = directions[dir], delta = dx + dy*b.width
  const player = s.player + delta
  if (!b.floor.has(player)) return
  const push = s.crates.includes(player), to = player + delta
  if (push && (!b.floor.has(to) || s.crates.includes(to))) return
  const crates = push ? s.crates.map(i => i === player ? to : i).sort((a,b) => a-b) : s.crates
  return { player, crates, facing: dir, moves: s.moves+1, pushes: s.pushes+Number(push) }
}

// Unit-cost edges include walking. The first goal dequeued minimizes moves.
function solve(b) {
  const dead = new Set([...b.floor].filter(i => !b.goals.includes(i)
    && (!b.floor.has(i-1) || !b.floor.has(i+1))
    && (!b.floor.has(i-b.width) || !b.floor.has(i+b.width))))
  const key = s => s.crates.reduce((n,i) => n*100+i, s.player)
  const seen = new Set([key(b.start)])
  let frontier = [b.start]
  while (frontier.length) {
    const next = []
    for (const s of frontier) {
      if (won(b,s)) return s.moves
      for (const dir of arrows) {
        const t = step(b,s,dir)
        if (!t || t.crates.some(i => dead.has(i))) continue
        const id = key(t)
        if (!seen.has(id)) { seen.add(id); next.push(t) }
      }
    }
    frontier = next
  }
  throw Error('Unsolvable')
}
function verify() {
  for (let level=1; level<=levels.length; level++) {
    try { console.log('Level %d: %d optimal moves', level, solve(board(level))) }
    catch (e) { console.error('Level %d: %s', level, e.message); process.exitCode = 1 }
  }
}

function fresh(level, previous) {
  return { level, ...board(level).start, history: [], solvedLevels: previous?.solvedLevels ?? [],
    totalMoves: previous?.totalMoves ?? 0, lastPlayer: owner, lastAction: 'init', statusText: 'Ready!' }
}
function play(s,action,name) {
  let b = board(s.level)
  if (['next','prev','reset'].includes(action)) {
    const offset = action === 'next' ? 1 : action === 'prev' ? -1 : 0
    s = fresh((s.level-1+offset+levels.length)%levels.length+1,s)
    b = board(s.level)
    s.statusText = action === 'reset' ? 'Level reset.' : 'Level '+s.level+' ready!'
  } else if (action === 'undo') {
    if (s.history.length) {
      Object.assign(s,s.history.pop())
      s.statusText = 'Move undone.'
    } else s.statusText = 'Nothing to undo.'
  } else if (!won(b,s)) {
    const next = step(b,s,action)
    if (next) {
      const { player, crates, facing, moves, pushes } = s
      s.history.push({ player, crates, facing, moves, pushes })
      if (s.history.length > 200) s.history.shift()
      s.statusText = (next.pushes > pushes ? 'Pushed ' : 'Moved ')+action+'.'
      Object.assign(s,next)
      s.totalMoves++
    } else s.statusText = 'Blocked! Try another direction.'
  }
  if (won(b,s)) {
    if (!s.solvedLevels.includes(s.level)) s.solvedLevels.push(s.level)
    s.statusText = 'Stage clear! Select Next.'
  }
  s.lastPlayer = name
  s.lastAction = action
  return s
}

const root = fileURLToPath(new URL('../',import.meta.url))
const statePath = root+'state/sokoban.json'
function readState() {
  const s = JSON.parse(readFileSync(statePath,'utf8'))
  const validLevel = n => Number.isInteger(n) && n>=1 && n<=levels.length
  const count = n => Number.isSafeInteger(n) && n>=0
  if (!validLevel(s.level)) throw Error('Invalid level')
  const b = board(s.level)
  function valid(p) {
    return b.floor.has(p.player) && Array.isArray(p.crates) && p.crates.length === b.goals.length
      && p.crates.every(i => b.floor.has(i)) && new Set([p.player,...p.crates]).size === p.crates.length+1
      && arrows.includes(p.facing) && count(p.moves) && count(p.pushes) && p.pushes <= p.moves
  }
  if (!valid(s) || !Array.isArray(s.history) || s.history.length>200 || !s.history.every(valid)
      || !count(s.totalMoves) || !Array.isArray(s.solvedLevels) || !s.solvedLevels.every(validLevel)
      || typeof s.statusText !== 'string' || !/^[a-zA-Z0-9 .!]*$/.test(s.statusText) || login(s.lastPlayer) !== s.lastPlayer) throw Error('Invalid game state')
  return s
}

function render(b,s) {
  const gold='#ffcf54', mint='#50f3af', cyan='#54e6ff', ink='#10131e', white='#eff5ff'
  const tile = 56, height = b.cells.length/b.width*tile+152
  const x0 = (840-b.width*tile)/2
  const rect = (x,y,w,h,c) => '<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
  const label = (x,y,t,c,size=18,anchor='start') =>
    '<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+c+'" text-anchor="'+anchor+'">'+t+'</text>'
  const group = (x,y,body) => '<g transform="translate('+x+' '+y+')">'+body+'</g>'
  const floor = rect(0,0,55,55,'#222b41')+rect(3,3,49,49,'#20283c')+rect(6,6,4,4,'#303a51')+rect(45,45,4,4,'#303a51')
  const brick = (x,y,w) => rect(x,y,w,25,'#394766')+rect(x,y,w,20,'#596d91')+rect(x,y,w,4,'#859ac0')+rect(x+4,y+6,5,3,'#687fa6')
  const wall = brick(1,1,53)+brick(1,29,25)+brick(29,29,25)
  const target = '<path fill="#825e2b" d="M28 6 50 28 28 50 6 28Z"/><path fill="'+gold+'" d="M28 9 47 28 28 47 9 28Z M28 16 16 28 28 40 40 28Z"/>'+rect(24,24,8,8,gold)
  function crate(done) {
    const edge = done ? mint : '#ffb454'
    return (done ? rect(0,0,56,56,'#276653') : '')+rect(2,3,52,52,'#141421')+rect(4,4,48,48,done ? '#167f65':'#a44d27')
      +rect(4,4,48,5,done ? gold:'#ffe099')+rect(4,9,5,38,edge)+rect(47,9,5,38,edge)+rect(4,47,48,4,edge)
      +rect(11,11,34,34,done ? '#155347':'#71351f')
      +(done ? '<path d="M14 28h6v6h6v-6h5v-6h5v-6h6v10h-5v6h-5v6h-5v5h-7v-5h-6Z" fill="'+gold+'"/>'
        : Array.from({length:7},(_,i) => rect(11+i*4,11+i*4,10,10,'#d97935')+rect(11+i*4,35-i*4,10,10,edge)).join(''))
      +[6,46].map(x => [6,46].map(y => rect(x,y,4,4,'#57382e')).join('')).join('')
  }
  const palette = { k:'#10131e', y:gold, o:'#e48427', w:white, b:'#4683ff', c:cyan, f:'#ffbd88', h:'#683e35' }
  const side = ['..hhfffffff..','..hhhffkf....','..hhhfffff...','...hhfff.....']
  const face = s.facing === 'up' ? ['..hhhhhhhhh..','..hhhhhhhhh..','..fhhhhhhhf..','....hhhhh....']
    : s.facing === 'down' ? ['..hfffffffh..','..ffkfffkff..','..ffkfffkff..','...fffffff...'] : side
  const worker = ['....yyyyy....','...yywwyyy...','..yyywyyyyy..','.ooooooooooo.',...face,
    '...cbcccbc...','..ccbbbbbcc..','..ffbybybff..','...hbb.bbh...','..kkk...kkk..']
  const sprite = worker.map((row,y) => [...row].map((c,x) => c==='.' ? '' : rect(2+4*(s.facing==='left'?12-x:x),2+y*4,4,4,palette[c])).join('')).join('')
  const tiles = b.cells.map((c,i) => {
    if (c !== '#' && !b.floor.has(i)) return ''
    const goal = b.goals.includes(i)
    return group(x0+i%b.width*tile,94+Math.floor(i/b.width)*tile,
      c==='#' ? wall : floor+(s.crates.includes(i) ? crate(goal) : (goal ? target : '')+(i===s.player ? sprite : '')))
  }).join('')
  const progress = filled(b,s)+'/'+b.goals.length
  const lights = [0,1].map(side => {
    const x = side ? 840-x0/2 : x0/2
    return levels.map((_,i) => group(x-12,height/2-81+i*36,
      rect(0,0,24,18,'#303c57')+rect(4,4,16,10,s.solvedLevels.includes(i+1) ? mint : i+1===s.level ? gold : '#192034'))).join('')
  }).join('')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="${height}" viewBox="0 0 840 ${height}">
<title>Sokoban · Level ${s.level} · ${s.moves} moves · ${progress} crates</title>
<rect width="840" height="${height}" rx="16" fill="${ink}"/>
<rect x="7" y="7" width="826" height="${height-14}" rx="11" fill="none" stroke="#36425d" stroke-width="2"/>
<g font-family="ui-monospace,Menlo,Consolas,monospace" font-weight="bold">
${label(30,45,'LEVEL '+s.level+'/'+levels.length,gold,23)}
${label(225,45,'MOVES '+s.moves,white,21)}
${label(436,45,'CRATES '+progress,cyan,21)}
${label(810,45,'SOLVED '+s.solvedLevels.length+'/'+levels.length,mint,21,'end')}
${label(30,73,'LAST: @'+s.lastPlayer,'#a4b8d7',16)}
${label(810,73,'PUSHES '+s.pushes,'#a4b8d7',16,'end')}
<g shape-rendering="crispEdges">${rect(28,82,784,2,'#303c57')}${lights}${tiles}</g>
${won(b,s) ? rect(24,height-50,792,35,mint)+label(420,height-24,'STAGE CLEAR!  >>  NEXT',ink,23,'middle')
 : label(420,height-23,'S O K O B A N   /   '+s.statusText,cyan,17,'middle')}
</g></svg>\n`
}

function save(s,svgOnly) {
  const b = board(s.level), svg = render(b,s)
  mkdirSync(root+'assets',{recursive:true})
  writeFileSync(root+'assets/sokoban.svg',svg)
  if (svgOnly) return
  mkdirSync(root+'state',{recursive:true})
  writeFileSync(statePath,JSON.stringify(s,null,2)+'\n')
  const path = root+'README.md'
  if (!existsSync(path)) return
  const before = readFileSync(path,'utf8')
  const line = `**Level ${s.level}/${levels.length}** · Moves ${s.moves} · Crates ${filled(b,s)}/${b.goals.length} · Last @${s.lastPlayer}${won(b,s) ? ' · 🏆 Stage clear! → Next' : ''}`
  const after = before.replace(/(<!-- SOKOBAN:STATUS -->)[\s\S]*?(<!-- \/SOKOBAN:STATUS -->)/,'$1\n'+line+'\n$2')
  if (before !== after) writeFileSync(path,after)
}
function run(args) {
  const [mode,action,flag,name] = args
  if (args.length === 1 && mode === '--verify') return verify()
  let s
  if (args.length === 1 && mode === '--init') s = fresh(1)
  else if (args.length === 1 && mode === '--svg-only') s = readState()
  else if (mode === '--action' && actions.includes(action) && (args.length === 2 || (args.length === 4 && flag === '--player')))
    s = play(readState(),action,login(name))
  else throw Error('Unknown action or invalid arguments.')
  save(s,mode === '--svg-only')
  console.log(JSON.stringify({ok:true,message:s.statusText,won:won(board(s.level),s),level:s.level,moves:s.moves}))
}
try { run(process.argv.slice(2)) }
catch (e) {
  console.log(JSON.stringify({ok:false,message:e.message}))
  process.exitCode = 1
}
