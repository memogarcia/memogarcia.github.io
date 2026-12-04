// Windows of the wowo desktop, part 2. Generated from the wowo design mock.
// Loaded before os.js so every window is on the desk when it starts.
document.querySelector("#desk .os-toasts").insertAdjacentHTML("beforebegin", `
  <section class="win pinit dim c-sun" style="--x:886px;--y:40px;--w:250px;--z:2" aria-label="Pin it">
      <div class="bar"><span class="bi c-sun">📌</span><span class="ttl">Pin it</span><a class="x" href="#boards">CANCEL</a></div>
      <div class="ab">
        <div class="preview-row"><span class="img" style="background:linear-gradient(160deg,#ffcf8a,#ff7d6b 60%,#6b3fa0)"></span><div><b>Photo from leo_draws</b><small>film photo ring room</small></div></div>
        <div><span class="lbl">Board</span>
          <span class="radio"><span class="o"></span><span>Saved</span></span>
          <span class="radio"><span class="o on"></span><span>film ideas</span></span>
          <span class="radio"><span class="o"></span><span>New board…</span></span>
        </div>
        <div><span class="lbl">Note</span><span class="field">try this light!</span></div>
      </div>
      <div class="foot"><a class="btn go" href="#boards">Pin</a></div>
    </section>
  <section class="win wide c-orange" style="--x:24px;--y:20px;--w:1112px;--h:610px;--z:3" aria-label="App maker">
      <div class="bar"><span class="bi c-orange">🛠️</span><span class="ttl">App maker · movie night poll · by kai_skates</span><a class="x" href="#here">CLOSE</a></div>
      <div class="ed-bar">
        <span class="btn">Undo</span>
        <span class="url">wowo.social/apps/<b>movie-night-poll</b> · version 1.2 · draft</span>
        <span class="saved">Saved</span>
        <span class="btn">▶ Try it</span>
        <span class="btn go">Share</span>
      </div>
      <div class="am">
        <aside class="am-tools">
          <h3>PARTS · DRAG IN</h3>
          <div><i>🔘</i>Button</div>
          <div><i>🔤</i>Text</div>
          <div><i>⌨️</i>Text box</div>
          <div><i>📊</i>Vote</div>
          <div><i>🖼️</i>Picture</div>
          <div><i>🎲</i>Dice</div>
          <div><i>⏱️</i>Timer</div>
          <div><i>📋</i>List</div>
        </aside>
        <div class="am-canvas">
          <section class="win c-orange" aria-label="Movie night poll app preview">
            <div class="bar"><span class="bi c-orange">🍿</span><span class="ttl">Movie night poll</span></div>
            <div class="poll">
              <div class="q">What do we watch friday?</div>
              <div class="opt sel" style="--v:58%"><i></i><span>space movie 🚀</span><span>4</span></div>
              <div class="opt" style="--v:29%"><i></i><span>the scary one 👻</span><span>2</span></div>
              <div class="opt" style="--v:14%"><i></i><span>cartoon marathon</span><span>1</span></div>
              <span class="field ph" style="min-height:32px;padding:6px 10px;font-size:12px">+ Add an option</span>
              <span class="who-voted">7 votes · in the room "friends tonight"</span>
            </div>
          </section>
        </div>
        <aside class="am-props">
          <section>
            <h3>SELECTED · VOTE OPTION</h3>
            <div class="prop">Label<span class="field">space movie 🚀</span></div>
            <div class="prop">Bar color<span class="field" style="background:#ffe3d0">peach</span></div>
          </section>
          <section>
            <h3>WHEN CLICKED</h3>
            <div class="when">
              <span class="lg ev">when <em>this option</em> is clicked</span>
              <span class="lg do">add 1 vote to <em>this option</em></span>
              <span class="lg do2">show results to <em>everyone in the room</em></span>
            </div>
          </section>
          <section>
            <h3>THIS APP CAN SEE</h3>
            <div class="perm">
              <p class="yes">✓ the room it is opened in</p>
              <p class="yes">✓ screen names of voters</p>
              <p class="no">✗ messages, friend list, photos</p>
            </div>
          </section>
          <section>
            <h3>SHARE</h3>
            <span class="radio" style="margin:0 8px 4px"><span class="o"></span><span>Only me</span></span>
            <span class="radio" style="margin:0 8px 4px"><span class="o on"></span><span>My friends<small>they can add it to rooms</small></span></span>
            <span class="radio" style="margin:0 8px"><span class="o"></span><span>App shelf<small>everyone, after a safety check</small></span></span>
          </section>
        </aside>
      </div>
    </section>
  <section class="win c-blue" style="--x:390px;--y:60px;--w:410px;--z:3" aria-label="Away message window">
      <div class="bar"><svg class="px"><use href="#px-note"/></svg><span class="ttl">Away message</span></div>
      <div class="ae">
        <div>
          <span class="lbl">What are you up to?</span>
          <span class="notefield">climbing 🧗 back around 9<span class="caret"></span></span>
        </div>
        <div>
          <span class="lbl">Saved</span>
          <div class="chips">
            <span class="chip">brb :)</span>
            <span class="chip">at work, talk later</span>
            <span class="chip">sleeping 💤</span>
            <span class="chip">no phone today</span>
            <span class="chip on">climbing 🧗 back around 9</span>
          </div>
        </div>
        <span class="check"><span class="box">✓</span>Reply to IMs with this message</span>
        <div class="preview">
          <span class="lbl">FRIENDS SEE</span>
          <div class="row"><span class="bi c-blue">🐞</span><div class="txt"><span class="who">june.bug <svg class="px"><use href="#px-note"/></svg></span><span class="say">climbing 🧗 back around 9</span></div></div>
        </div>
      </div>
      <div class="foot"><a class="btn" href="#here">Stay here</a><a class="btn go" href="#saver">Go away</a></div>
    </section>
  <section class="win c-blue" style="--x:470px;--y:44px;--w:350px;--z:3" aria-label="While you were away">
      <div class="bar"><span class="appicon"><i></i><i></i></span><span class="ttl">While you were away</span></div>
      <div class="wb">
        <p class="lead">2 messages waited for you.</p>
        <div class="wbrow"><span class="bi m c-orange">🛹</span><div class="txt"><span class="n c-orange">kai_skates</span><span class="say">how was climbing??</span></div><span class="tm">7:02 PM</span></div>
        <div class="wbrow"><span class="bi m c-sun">🎧</span><div class="txt"><span class="n c-sun">priyaaa</span><span class="say">call tmrw? i have news</span></div><span class="tm">8:15 PM</span></div>
        <div class="wbrow"><span class="bi m c-grape">🌙</span><div class="txt"><span class="n c-grape">noorlights</span><span class="say">signed your guestbook</span></div><span class="tm">5:30 PM</span></div>
        <div class="wbend"><span>That's everything.</span><a class="btn go" href="#here">Done</a></div>
      </div>
    </section>
  <section class="win wide c-grape" style="--x:24px;--y:22px;--w:554px;--h:604px;--z:3" aria-label="Chat room: film photo ring">
      <div class="bar"><span class="bi c-grape">📷</span><span class="ttl">film photo ring · chat room</span><a class="x" href="#here">LEAVE ROOM</a></div>
      <div class="strip">Topic: show your last roll · open to ring members · host <b class="n c-grape">noorlights</b></div>
      <div class="room-body">
        <div class="room-main">
          <div class="log room-log">
            <p class="sys"><svg class="px"><use href="#px-door-open"/></svg><b>noorlights</b> came in</p>
            <p><span class="n c-grape">noorlights:</span> ok who shot film this week</p>
            <p><span class="n c-graph">leo_draws:</span> me!! portra in the snow</p>
            <div class="shared">
              <div class="ph-strip"><span></span><span></span><span></span></div>
              <small>leo_draws shared 3 photos</small>
            </div>
            <p><span class="n c-teal">mika.moth:</span> my first roll ever, be nice 🙈</p>
            <p><span class="n c-blue">june.bug:</span> the light in the second one!!</p>
            <p class="sys"><svg class="px"><use href="#px-door-shut"/></svg><b>tomas_at_sea</b> left · sailing til sunday ⛵</p>
            <p><span class="n c-grape">noorlights:</span> mika welcome :) we all overexposed our first</p>
            <!--said--><p class="typing">mika.moth is typing…</p>
          </div>
          <div class="tools"><span><b>B</b></span><span><i>I</i></span><span><u>U</u></span><span class="sep"></span><span>🙂</span><span>📷</span></div>
          <form class="compose" action="#room" method="get"><!--kept--><input class="field" name="say" placeholder="Type a message" maxlength="300" autocomplete="off" required aria-label="Message"><span class="btn">Photo</span><button class="btn go">Send</button></form>
        </div>
        <aside class="members">
          <div class="groups">
            <div class="gh"><span class="tri"></span>Here <span class="c">7</span></div>
            <div class="row on"><span class="bi c-grape">🌙</span><div class="txt"><span class="who">noorlights</span></div><span class="host">HOST</span></div>
            <div class="row on"><span class="bi c-blue">🐞</span><div class="txt"><span class="who">june.bug</span></div></div>
            <div class="row on"><span class="bi c-graph">✏️</span><div class="txt"><span class="who">leo_draws</span></div></div>
            <div class="row"><span class="bi c-teal">🦋</span><div class="txt"><span class="who">mika.moth</span><span class="say">ring member</span></div></div>
            <div class="row"><span class="bi c-sun">🎞️</span><div class="txt"><span class="who">filmfan_jo</span><span class="say">ring member</span></div></div>
            <div class="row"><span class="bi c-sage">🌲</span><div class="txt"><span class="who">pinecone</span><span class="say">ring member</span></div></div>
            <div class="row"><span class="bi c-pink">🍓</span><div class="txt"><span class="who">berry.tv</span><span class="say">ring member</span></div></div>
            <div class="gh"><span class="tri"></span>Away <span class="c">1</span></div>
            <div class="row awayish"><span class="bi c-lime">⚽</span><div class="txt"><span class="who">ana_banana <svg class="px"><use href="#px-note"/></svg></span><span class="say">post-practice nap 😴</span></div></div>
          </div>
          <div class="mfoot"><span class="btn">Invite</span><span class="btn">Report</span></div>
        </aside>
      </div>
    </section>
  <section class="win rooms dim c-blue" style="--x:590px;--y:22px;--w:256px;--z:2" aria-label="Rooms">
      <div class="bar"><span class="appicon"><i></i><i></i></span><span class="ttl">Rooms</span><a class="x" href="#here">CLOSE</a></div>
      <div class="groups">
        <div class="gh"><span class="tri"></span>Open now <span class="c">4</span></div>
        <div class="row c-orange"><span class="ri">🛹</span><div class="txt"><span class="who"><b>friends tonight</b></span><span class="say">your friends</span></div><span class="cnt"><span class="dot"></span>4</span></div>
        <div class="row sel c-grape"><span class="ri">📷</span><div class="txt"><span class="who"><b>film photo ring</b></span><span class="say">ring room</span></div><span class="cnt"><span class="dot"></span>7</span></div>
        <div class="row c-teal"><span class="ri">🧗</span><div class="txt"><span class="who"><b>climbing ring</b></span><span class="say">ring room</span></div><span class="cnt"><span class="dot"></span>3</span></div>
        <div class="row c-sun"><span class="ri">📚</span><div class="txt"><span class="who"><b>late homework</b></span><span class="say">kai_skates invited you</span></div><span class="cnt"><span class="dot"></span>5</span></div>
        <p class="note">A room closes when everyone leaves.</p>
      </div>
      <div class="foot"><span class="btn go">New room</span></div>
    </section>
  <section class="win c-blue" style="--x:410px;--y:96px;--w:350px;--z:3" aria-label="Sign off window">
      <div class="bar"><span class="appicon"><i></i><i></i></span><span class="ttl">Sign off</span></div>
      <div class="sf">
        <span class="logo asleep" role="img" aria-label="wowo, asleep"><span>w</span><i></i><span>w</span><i></i></span>
        <div>
          <span class="lbl">Leave an away message</span>
          <span class="notefield">sleeping 💤 talk tmrw<span class="caret"></span></span>
        </div>
        <p class="promise">Messages wait for you. No notifications until you sign on.</p>
      </div>
      <div class="foot"><a class="btn" href="#here">Stay</a><a class="btn go" href="#sign-on">Sign off</a></div>
    </section>
  <nav class="menu c-blue" aria-label="wowo menu">
      <div class="who"><span class="bi m c-blue">🐞</span>june.bug</div>
      <ul>
        <li><a href="#here"><span class="appicon"><i></i><i></i></span>Friend list</a></li>
        <li><a href="#my-page"><span class="bi c-blue">🐞</span>My page</a></li>
        <li><a href="#apps"><span class="bi c-graph">🎧</span>Music</a></li>
        <li><a href="#video"><span class="bi c-graph">📺</span>Video</a></li>
        <li class="hl"><a href="#apps"><span class="bi c-pink">📅</span>Plans</a></li>
        <li><a href="#room"><span class="bi c-grape">💬</span>Chat rooms</a></li>
        <li><a href="#find"><span class="bi c-teal">🔎</span>Find people</a></li>
        <li><a href="#apps"><span class="bi c-teal">📷</span>Photos</a></li>
        <li><a href="#boards"><span class="bi c-sun">📌</span>Boards</a></li>
        <li><a href="#app-maker"><span class="bi c-orange">🛠️</span>App maker</a></li>
        <li><a href="#cut"><span class="bi c-pink">✂️</span>Cut</a></li>
        <li><a href="#typewriter"><span class="bi c-sun">⌨️</span>Typewriter</a></li>
        <hr>
        <li><a href="#why"><span class="bi c-sun">💌</span>Why wowo</a></li>
        <li><a href="#stay"><span class="bi c-lime">🔑</span>Stay on wowo<small>KEEP YOUR NAME</small></a></li>
        <li><a href="#away"><svg class="px"><use href="#px-note"/></svg>Away message</a></li>
        <li><a href="#sign-off"><svg class="px"><use href="#px-door-shut"/></svg>Sign off<small>DOOR CLOSES</small></a></li>
      </ul>
    </nav>

`);
