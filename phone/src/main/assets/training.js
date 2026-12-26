let lastSession
function toggleLibrary(){
 $('browserList').hidden=!$('browserList').hidden
 $('libraryToggle').setAttribute('aria-expanded',String(!$('browserList').hidden))
}
function trainingLayout(){
 $('training').classList.toggle('guided',!!s?.plan)
 $('liveMetrics').hidden=!s
 $('training').classList.toggle('idle',!s)
 if(s?.id!==lastSession){
  lastSession=s?.id
  $('browserList').hidden=!s
 }
 $('libraryToggle').setAttribute('aria-expanded',String(!$('browserList').hidden))
}

function motionIcon(name){
 const icons={
  History:'M3 4v5h5M3 9a9 9 0 1 1 .5 7M12 7v5l3.5 2',
  Train:'M3 9v6m3-9v12m12-12v12m3-9v6M6 12h12',
  Recovery:'M21 3C16 6 4 3 4 14a6.5 6.5 0 0 0 6 6C21 20 21 9 21 3ZM3 21l12-11',
  Analytics:'M4 19V12M12 19V5M20 19V9',
  Push:'M3 12h3m12 0h3M6 8v8m12-8v8M6 12h12M9 6l3-3 3 3M12 3v5',
  Pull:'M3 6h18M6 4v5m12-5v5M12 10v11m-4-4 4 4 4-4',
  Legs:'M6 3h8l-1 8 6 5q3 1 2 4H4v-6l2-4zM4 16l8 1h8M6 10h7'
 }
 return '<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+(icons[name]||icons.Train)+'"/></svg>'
}
for(const el of document.querySelectorAll('.tabs button,header button')){
 el.insertAdjacentHTML('afterbegin',motionIcon(el.textContent))
}
