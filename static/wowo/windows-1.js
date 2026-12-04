// Windows of the wowo desktop, part 1. Generated from the wowo design mock.
// Loaded before os.js so every window is on the desk when it starts.
document.querySelector("#desk .os-toasts").insertAdjacentHTML("beforebegin", `

  <section class="win flist c-blue" style="--x:858px;--y:22px;--w:278px;--h:540px;--z:2" aria-label="Friend list">
      <div class="bar"><span class="appicon"><i></i><i></i></span><span class="ttl">Friend list</span><a class="x" href="#sign-off">SIGN OFF</a></div>
      <div class="me">
        <span class="bi l c-blue">🐞</span>
        <div><div class="nm">june.bug</div><span class="pill"><span class="dot"></span>Here<span class="down"></span></span></div>
      </div>
      <div class="groups">
        <div class="gh"><span class="tri"></span>Here <span class="c">3</span></div>
        <a class="row on sel c-orange" href="#here"><span class="bi c-orange">🛹</span><div class="txt"><span class="who">kai_skates</span></div></a>
        <a class="row on" href="#page"><span class="bi c-grape">🌙</span><div class="txt"><span class="who">noorlights</span></div></a>
        <div class="row on"><span class="bi c-teal">🎣</span><div class="txt"><span class="who">grandpa_jo</span></div></div>
        <div class="gh"><span class="tri"></span>Away <span class="c">4</span></div>
        <div class="row"><span class="bi c-pink">🥟</span><div class="txt"><span class="who">mochi.exe <svg class="px"><use href="#px-note"/></svg></span><span class="say">making dumplings. brb :)</span></div></div>
        <div class="row"><span class="bi c-lime">⚽</span><div class="txt"><span class="who">ana_banana <svg class="px"><use href="#px-note"/></svg></span><span class="say">practice!! back at 7</span></div></div>
        <div class="row"><span class="bi c-graph">✏️</span><div class="txt"><span class="who">leo_draws <svg class="px"><use href="#px-note"/></svg></span><span class="say">drawing. phone's in the other room</span></div></div>
        <div class="row"><span class="bi c-sage">🌻</span><div class="txt"><span class="who">Mom <svg class="px"><use href="#px-note"/></svg></span><span class="say">in the garden. call if it's urgent</span></div></div>
        <div class="gh"><span class="tri shut"></span>Signed off <span class="c">9</span><span class="hint">messages wait</span></div>
      </div>
      <div class="bfoot"><a class="btn" href="#here">IM</a><a class="btn" href="#away">Away message</a><a class="btn" href="#my-page">My page</a></div>
    </section>
  <section class="win c-orange" style="--x:300px;--y:110px;--w:450px;--h:350px;--z:3" aria-label="IM with kai_skates">
      <div class="bar"><span class="bi c-orange">🛹</span><span class="ttl">kai_skates</span><a class="x" href="#here">CLOSE</a></div>
      <div class="strip"><span class="dot"></span>here</div>
      <div class="log">
        <p><span class="n c-orange">kai_skates:</span> JUNE. you're on!!</p>
        <p><span class="n c-blue">june.bug:</span> hiii :) just got home</p>
        <p><span class="n c-orange">kai_skates:</span> skate park later? noor's coming</p>
        <p><span class="n c-blue">june.bug:</span> can't, climbing at 6:30. tmrw?</p>
        <!--said--><p class="typing">kai_skates is typing…</p>
      </div>
      <div class="tools"><span><b>B</b></span><span><i>I</i></span><span><u>U</u></span><span class="sep"></span><span>A</span><span>🙂</span></div>
      <form class="compose" action="#here" method="get"><!--kept--><input class="field" name="say" placeholder="Type a message" maxlength="300" autocomplete="off" required aria-label="Message"><button class="btn go">Send</button></form>
    </section>
  <section class="win wide c-grape" style="--x:36px;--y:22px;--w:800px;--h:526px;--z:3" aria-label="noorlights page">
      <div class="bar"><span class="bi c-grape">🌙</span><span class="ttl">noorlights · page</span><a class="x" href="#here">CLOSE</a></div>
      <div class="addr"><span class="url">wowo.social/<b>noorlights</b></span><a class="btn" href="#here">IM noor</a></div>
      <div class="vp">
        <article class="hp">
          <div class="hp-head">
            <span class="bi xl c-grape">🌙</span>
            <div>
              <div class="hp-name">noorlights</div>
              <div class="hp-meta">
                <span><span class="dot"></span>here</span>
                <span>mood: cozy ☕</span>
                <span>♫ "slow bus home" · Lake Moth</span>
              </div>
            </div>
          </div>
          <div class="hp-cols">
            <div class="hp-box">
              <h3>ABOUT ME</h3>
              <p>film photos, night walks, too many plants. ask me about moths.</p>
              <h3>LATEST ROLL</h3>
              <div class="roll" aria-label="four film photos"><span></span><span></span><span></span><span></span></div>
            </div>
            <div class="hp-box">
              <h3>GUESTBOOK · 3</h3>
              <ul class="gb">
                <li><span class="when">NOV 9</span><span class="n c-pink">mochi.exe</span> the night walk photos!!! 😭</li>
                <li><span class="when">NOV 8</span><span class="n c-orange">kai_skates</span> skate sat??</li>
                <li><span class="when">NOV 7</span><span class="n c-teal">grandpa_jo</span> Lovely page Noor. Call your grandmother. Love, Grandpa</li>
              </ul>
              <div class="gb-sign"><span class="field">miss our walks. thursday?<span class="caret"></span></span><span class="btn grape">Sign</span></div>
            </div>
          </div>
          <div class="ring"><a href="#find">◂ PREV</a><a href="#room"><b>FILM PHOTO RING</b> · 41 PAGES · RANDOM</a><a href="#find">NEXT ▸</a></div>
        </article>
      </div>
    </section>
  <section class="win wide c-teal" style="--x:30px;--y:22px;--w:790px;--h:604px;--z:3" aria-label="wowo directory">
      <div class="bar"><span class="appicon"><i></i><i></i></span><span class="ttl">Directory</span><a class="x" href="#here">CLOSE</a></div>
      <div class="addr"><span class="url">wowo.social/<b>directory/film-and-photos</b></span><a class="btn" href="#page">Random page</a></div>
      <div class="dir">
        <nav class="hoods" aria-label="Neighborhoods">
          <h3>NEIGHBORHOODS</h3>
          <ul>
            <li class="on c-teal">📷 Film &amp; photos<small>412</small></li>
            <li>🛹 Skate &amp; bikes<small>388</small></li>
            <li>🧗 Climbing<small>156</small></li>
            <li>🌱 Plants<small>903</small></li>
            <li>✏️ Drawing<small>1.2k</small></li>
            <li>🎹 Making music<small>540</small></li>
            <li>🎮 Games<small>2.1k</small></li>
            <li>🍳 Cooking<small>677</small></li>
            <li>📚 Books<small>815</small></li>
            <li>🌙 Night owls<small>301</small></li>
            <li>🏙️ Near you<small>64</small></li>
          </ul>
        </nav>
        <div class="dir-main">
          <div class="dir-top"><span class="field ph">Search interests, rings, or an exact screen name</span><span class="btn go">Search</span></div>
          <div class="crumb">Directory › <b>Film &amp; photos</b> · 412 pages · 9 rings</div>
          <h3 style="margin:2px 0 0">RINGS</h3>
          <div class="ringrow">
            <a class="ringchip live" href="#room">💬 film photo ring <small>41 pages · room open, 7 here</small></a>
            <span class="ringchip">darkroom ring <small>18</small></span>
            <span class="ringchip">disposable camera ring <small>63</small></span>
            <span class="ringchip">photo walk ring <small>29</small></span>
          </div>
          <h3 style="margin:4px 0 0">PAGES · RANDOM ORDER</h3>
          <div class="cards">
            <article class="card">
              <div class="top"><span class="bi l c-teal">🦋</span><div><div class="nm">mika.moth <span class="dot"></span></div><div class="line">first roll ever. moths, lamps, night buses</div></div></div>
              <div class="tags"><span>film photo ring</span><span>night owls</span></div>
              <div class="acts"><a class="btn" href="#page">Visit page</a><span class="btn go">Add friend</span></div>
            </article>
            <article class="card">
              <div class="top"><span class="bi l c-sun">🎞️</span><div><div class="nm">filmfan_jo <svg class="px"><use href="#px-note"/></svg></div><div class="line">develops at home. ask me about chemicals</div></div></div>
              <div class="tags"><span>darkroom ring</span><span class="open">open to new friends</span></div>
              <div class="acts"><a class="btn" href="#page">Visit page</a><span class="btn go">Add friend</span></div>
            </article>
            <article class="card">
              <div class="top"><span class="bi l c-sage">🌲</span><div><div class="nm">pinecone <span class="dot off"></span></div><div class="line">forests on expired film · sundays only</div></div></div>
              <div class="tags"><span>photo walk ring</span><span>plants</span></div>
              <div class="acts"><a class="btn" href="#page">Visit page</a><span class="btn go">Add friend</span></div>
            </article>
            <article class="card">
              <div class="top"><span class="bi l c-pink">🍓</span><div><div class="nm">berry.tv <span class="dot"></span></div><div class="line">disposable cameras at every party</div></div></div>
              <div class="tags"><span>disposable camera ring</span><span class="open">open to new friends</span></div>
              <div class="acts"><a class="btn" href="#page">Visit page</a><span class="btn go">Add friend</span></div>
            </article>
          </div>
          <p class="dir-note">No follower counts. No ranking. Shuffle again with Random page.</p>
        </div>
      </div>
    </section>
  <section class="win dim c-blue" style="--x:846px;--y:22px;--w:290px;--z:2" aria-label="Add friend">
      <div class="bar"><span class="appicon"><i></i><i></i></span><span class="ttl">Add friend</span><a class="x" href="#here">CLOSE</a></div>
      <div class="ab">
        <div><span class="lbl">Exact screen name</span><span class="field">mika.moth<span class="caret"></span></span></div>
        <div class="found"><span class="bi m c-teal">🦋</span><div class="txt"><b>mika.moth</b><span class="say">in film photo ring with noorlights</span></div><span class="btn go">Add</span></div>
        <hr>
        <span class="lbl">Your link</span>
        <div class="share">
          <svg viewBox="0 0 21 21" aria-label="QR code for your page"><path fill="#161a33" d="M0 0h7v1H0zM8 0h2v1H8zM11 0h1v1H11zM14 0h7v1H14zM0 1h1v1H0zM6 1h1v1H6zM8 1h2v1H8zM11 1h2v1H11zM14 1h1v1H14zM20 1h1v1H20zM0 2h1v1H0zM2 2h3v1H2zM6 2h1v1H6zM8 2h3v1H8zM12 2h1v1H12zM14 2h1v1H14zM16 2h3v1H16zM20 2h1v1H20zM0 3h1v1H0zM2 3h3v1H2zM6 3h1v1H6zM8 3h1v1H8zM12 3h1v1H12zM14 3h1v1H14zM16 3h3v1H16zM20 3h1v1H20zM0 4h1v1H0zM2 4h3v1H2zM6 4h1v1H6zM9 4h1v1H9zM11 4h2v1H11zM14 4h1v1H14zM16 4h3v1H16zM20 4h1v1H20zM0 5h1v1H0zM6 5h1v1H6zM8 5h2v1H8zM11 5h1v1H11zM14 5h1v1H14zM20 5h1v1H20zM0 6h7v1H0zM8 6h1v1H8zM10 6h1v1H10zM12 6h1v1H12zM14 6h7v1H14zM8 7h1v1H8zM10 7h2v1H10zM0 8h2v1H0zM4 8h1v1H4zM6 8h1v1H6zM9 8h1v1H9zM11 8h2v1H11zM14 8h1v1H14zM16 8h1v1H16zM0 9h1v1H0zM4 9h1v1H4zM7 9h1v1H7zM9 9h1v1H9zM14 9h2v1H14zM17 9h4v1H17zM0 10h1v1H0zM2 10h3v1H2zM6 10h2v1H6zM12 10h3v1H12zM17 10h4v1H17zM2 11h4v1H2zM12 11h1v1H12zM17 11h3v1H17zM0 12h11v1H0zM13 12h5v1H13zM20 12h1v1H20zM9 13h4v1H9zM14 13h2v1H14zM18 13h1v1H18zM20 13h1v1H20zM0 14h7v1H0zM12 14h3v1H12zM18 14h2v1H18zM0 15h1v1H0zM6 15h1v1H6zM13 15h1v1H13zM15 15h5v1H15zM0 16h1v1H0zM2 16h3v1H2zM6 16h1v1H6zM9 16h1v1H9zM13 16h5v1H13zM0 17h1v1H0zM2 17h3v1H2zM6 17h1v1H6zM8 17h1v1H8zM11 17h1v1H11zM16 17h2v1H16zM19 17h1v1H19zM0 18h1v1H0zM2 18h3v1H2zM6 18h1v1H6zM9 18h2v1H9zM13 18h3v1H13zM18 18h1v1H18zM0 19h1v1H0zM6 19h1v1H6zM9 19h1v1H9zM11 19h2v1H11zM17 19h1v1H17zM20 19h1v1H20zM0 20h7v1H0zM8 20h3v1H8zM12 20h3v1H12zM16 20h2v1H16zM20 20h1v1H20z"/></svg>
          <div><div class="url">wowo.social/june.bug</div><span class="btn">Copy link</span></div>
        </div>
      </div>
    </section>
  <section class="win wide c-blue" style="--x:24px;--y:20px;--w:1112px;--h:610px;--z:3" aria-label="My page editor">
      <div class="bar"><span class="bi c-blue">🐞</span><span class="ttl">My page · editing</span><a class="x" href="#here">CLOSE</a></div>
      <div class="ed-bar">
        <span class="btn">Undo</span>
        <span class="url">wowo.social/<b>june.bug</b> · draft</span>
        <span class="saved">Draft saved</span>
        <span class="btn">See it as a visitor</span>
        <a class="btn go" href="#page">Publish</a>
      </div>
      <div class="ed">
        <aside class="ed-side">
          <div class="ed-tabs"><span class="on">Blocks</span><span>Look</span><span>CSS</span></div>
          <h3>ON YOUR PAGE · DRAG TO MOVE</h3>
          <div class="blk sel"><span class="grip">⋮⋮</span>About me</div>
          <div class="blk"><span class="grip">⋮⋮</span>Photos<span class="eye">from Photos</span></div>
          <div class="blk"><span class="grip">⋮⋮</span>Now playing<span class="eye">from Music</span></div>
          <div class="blk"><span class="grip">⋮⋮</span>Guestbook</div>
          <div class="blk"><span class="grip">⋮⋮</span>My rings</div>
          <h3>ADD A BLOCK</h3>
          <div class="addblk"><span>+ Links</span><span>+ Plans</span><span>+ Quote</span><span>+ Video</span><span>+ Favorite things</span></div>
          <h3>BACKGROUND</h3>
          <div class="tiles">
            <i class="on" style="background:#bfe0ff radial-gradient(circle,#fff 0 2px,transparent 2.5px) 0 0/10px 10px"></i>
            <i style="background:#24164a radial-gradient(circle,#f3d6ff 0 1px,transparent 1.5px) 0 0/8px 8px"></i>
            <i style="background:repeating-conic-gradient(#ffd6e1 0 25%,#fff 0 50%) 0 0/10px 10px"></i>
            <i style="background:linear-gradient(#ffb275,#f08355)"></i>
            <i style="background:#daf3c9 repeating-linear-gradient(45deg,#b9e4a0 0 3px,transparent 3px 8px)"></i>
          </div>
          <h3>FONT</h3>
          <div class="fonts"><span class="on" style="font-family:var(--fun)">Round</span><span style="font-family:var(--doc)">Web</span><span style="font-family:var(--px);font-size:9px">PIXEL</span><span style="font-family:'Comic Sans MS','Chalkboard SE'">Hand</span></div>
          <h3>CSS · FOR TINKERERS</h3>
          <div class="css-peek">.mp-name { color: #c4271c; }<small>Styles only. No scripts.</small></div>
        </aside>
        <div class="ed-view">
          <article class="mp">
            <div class="mp-head">
              <span class="bi xl c-blue">🐞</span>
              <div>
                <div class="mp-name">june.bug</div>
                <div class="mp-meta"><span><span class="dot"></span>here</span><span>mood: excited 🧗</span><span>♫ "slow bus home" · Lake Moth</span></div>
              </div>
            </div>
            <div class="mp-blk sel">
              <span class="blk-tools"><span>Edit</span><span>↑</span><span>↓</span><span>Hide</span></span>
              <h3>ABOUT ME</h3>
              <p>climber, bad skater, good friend. collecting ladybugs since 4th grade<span class="caret"></span></p>
            </div>
            <div class="mp-cols">
              <div class="mp-blk">
                <h3>PHOTOS</h3>
                <div class="roll"><span></span><span></span><span></span></div>
              </div>
              <div class="mp-blk">
                <h3>GUESTBOOK</h3>
                <div class="empty">No entries yet.<br><b>Share your link</b> and friends can sign it.</div>
              </div>
            </div>
            <div class="ring" style="background:#1b1b22;color:#ffd6d2"><span>◂ PREV</span><span><b>CLIMBING RING</b> · 23 PAGES</span><span>NEXT ▸</span></div>
          </article>
        </div>
      </div>
    </section>
  <section class="win dim c-grape" style="--x:262px;--y:22px;--w:410px;--h:326px;--z:2" aria-label="Video chat with noorlights">
      <div class="bar"><span class="bi c-grape">📹</span><span class="ttl">Video chat · noorlights</span><a class="x" href="#here">CLOSE</a></div>
      <div class="vc">
        <span class="rec"><i></i>BOTH HERE · 12:04</span>
        <span class="tagname">NOORLIGHTS</span>
        <span class="self" aria-label="your camera"></span>
      </div>
      <div class="callbar"><span class="btn">Mute</span><span class="btn">Camera</span><span class="btn">Share screen</span><span class="btn stop">Hang up</span></div>
    </section>
  <section class="win jb dim c-graph" style="--x:262px;--y:366px;--w:410px;--h:262px;--z:1" aria-label="Music">
      <div class="bar"><span class="bi c-graph">🎧</span><span class="ttl">Music · listening together</span><a class="x" href="#here">CLOSE</a></div>
      <div class="together"><span class="bi c-blue">🐞</span><span class="bi c-orange">🛹</span><span><b>june.bug</b> and <b>kai_skates</b> hear the same song</span></div>
      <div class="lcd">
        <div class="top"><span class="time">02:14</span><span>FROM YOUR MUSIC APP</span></div>
        <div class="marquee"><span>SLOW BUS HOME · LAKE MOTH · SHOWS ON YOUR PAGE · </span></div>
        <div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>
      <ol class="pl">
        <li class="on"><span>slow bus home · Lake Moth</span><span class="by">june.bug</span></li>
        <li><span>dial tone summer · The Modems</span><span class="by">kai_skates</span></li>
      </ol>
    </section>
  <section class="win c-pink" style="--x:700px;--y:24px;--w:300px;--z:3" aria-label="Plans">
      <div class="bar"><span class="bi c-pink">📅</span><span class="ttl">Plans · new plan</span><a class="x" href="#here">CLOSE</a></div>
      <div class="plan">
        <div class="plan-head">
          <span class="cal"><b>SAT</b><span>15</span></span>
          <div><div class="t1">skate sesh 🛹</div><div class="t2">2:00 PM · Riverside skate park</div></div>
        </div>
        <div class="map" aria-label="map"><span class="road"></span><span class="park"></span><span class="pin">📍</span><small>RIVERSIDE · 12 MIN BY BUS</small></div>
        <div class="going">
          <div class="row"><span class="bi c-orange">🛹</span><div class="txt"><span class="who">kai_skates</span></div><span class="rsvp yes">Going</span></div>
          <div class="row"><span class="bi c-grape">🌙</span><div class="txt"><span class="who">noorlights</span></div><span class="rsvp maybe">Maybe</span></div>
          <div class="row"><span class="bi c-lime">⚽</span><div class="txt"><span class="who">ana_banana</span></div><span class="rsvp wait">Sees it at 7</span></div>
        </div>
        <div class="tie"><svg class="px"><use href="#px-note"/></svg><span>During the plan your away message says: <b>at the skate park 🛹 back ~5</b></span></div>
      </div>
      <div class="foot"><span class="btn">Maybe</span><span class="btn go">I'm in</span></div>
    </section>
  <section class="win dim c-teal" style="--x:722px;--y:476px;--w:330px;--z:2" aria-label="Shared photos">
      <div class="bar"><span class="bi c-teal">📷</span><span class="ttl">Photos · roll with noorlights</span><a class="x" href="#here">CLOSE</a></div>
      <div class="ph-body">
        <div class="ph-strip"><span></span><span class="new"></span><span class="new"></span><span class="new"></span><span></span></div>
        <div class="ph-meta"><span>3 new from noorlights</span><span class="btn">Add from phone</span></div>
      </div>
    </section>
  <section class="win wide c-sun" style="--x:24px;--y:20px;--w:840px;--h:610px;--z:3" aria-label="Boards">
      <div class="bar"><span class="bi c-sun">📌</span><span class="ttl">Boards · climbing trip</span><a class="x" href="#here">CLOSE</a></div>
      <div class="bd">
        <nav class="bd-list" aria-label="My boards">
          <h3>MY BOARDS</h3>
          <ul>
            <li>📥 Saved<small>32</small></li>
            <li class="on c-sun">🧗 climbing trip<small>9</small></li>
            <li style="background:none;font-weight:400"><span class="who">with kai_skates, noorlights</span></li>
            <li>📷 film ideas<small>14</small></li>
            <li>🍜 recipes to try<small>21</small></li>
            <li>🎨 page ideas<small>7</small></li>
          </ul>
          <h3 style="margin-top:14px">SHARED WITH ME</h3>
          <ul>
            <li>🎂 mom's birthday<small>5</small></li>
          </ul>
        </nav>
        <div class="cork">
          <span class="bd-members"><span class="bi c-blue">🐞</span><span class="bi c-orange">🛹</span><span class="bi c-grape">🌙</span>3 can add · New pin</span>

          <figure class="pin polaroid" style="--px:34px;--py:40px;--pw:150px;--r:-4deg;margin:0">
            <div class="img" style="background:linear-gradient(#9fd0f5 0 45%,#c9b49a 45% 70%,#8a7356 70%)"></div>
            <span>the wall!!</span>
          </figure>

          <div class="pin sticky" style="--px:212px;--py:30px;--pw:150px;--r:3deg;--pinc:#4a85f2">bring: chalk, tape, snacks, kai's spare shoes</div>

          <div class="pin card" style="--px:392px;--py:44px;--pw:212px;--r:-1.5deg;--pinc:#3cc552">
            <div class="top"><span class="bi m c-teal">🦋</span><div><b>mika.moth</b><small>page · climbing ring</small></div></div>
            <div class="src">PINNED BY NOORLIGHTS</div>
          </div>

          <div class="pin ticket" style="--px:60px;--py:262px;--pw:230px;--r:2deg;--pinc:#8757fb">
            <span class="cal"><b>SAT</b><span>22</span></span>
            <b>trip to the crag</b><br><small>8:00 AM · bus 14 · 3 going</small>
          </div>

          <div class="pin card" style="--px:338px;--py:222px;--pw:230px;--r:-2deg;--pinc:#e8443a">
            <div class="top"><span class="bi m c-graph">🔗</span><div><b>Beginner route guide</b><small>a link from outside wowo</small></div></div>
            <div class="src">PINNED BY KAI_SKATES</div>
          </div>

          <div class="pin song" style="--px:404px;--py:372px;--pw:200px;--r:3deg;--pinc:#ffd23f">
            ♫ <b>dial tone summer</b> · The Modems
            <div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
          </div>

          <figure class="pin polaroid" style="--px:120px;--py:390px;--pw:130px;--r:-6deg;--pinc:#3cc552;margin:0">
            <div class="img" style="background:radial-gradient(circle at 60% 35%,#ffe9a3 0 12%,transparent 13%),linear-gradient(#ffb275,#f08355)"></div>
            <span>last time ☀️</span>
          </figure>
        </div>
      </div>
    </section>
`);
