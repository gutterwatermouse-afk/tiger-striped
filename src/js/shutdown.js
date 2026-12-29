  // files/js/shutdown.js
  /* The closing screen: four seconds of almost black with the copper mark, and the
     glow behind it dimming to nothing. It plays when the office is closed from
     inside the app, which is the one moment a browser lets us paint: a tab that is
     being shut cannot be held open for four seconds, by us or by anyone. */
  var SHUTDOWN_MS = 4e3;
  var shutdownRunning = false;
  var shutdownTimer = null;
  function shutdownScreen() {
    return typeof document === "undefined" ? null : document.getElementById("tsf-shutdown");
  }
  /* Plays the screen, then runs what the close was for. A second call while it is
     running only joins the first: a person who presses twice still waits once. */
  function playShutdown(done) {
    const finish = typeof done === "function" ? done : () => {
    };
    const el = shutdownScreen();
    if (!el || shutdownRunning) {
      if (!el) finish();
      else el.dataset.after = el.dataset.after || "";
      if (shutdownRunning) el.__after = finish;
      return;
    }
    shutdownRunning = true;
    el.hidden = false;
    el.classList.remove("run");
    /* A reflow between the two class changes restarts the animation, so a second
       close later in the same page still plays from the top. */
    void el.offsetWidth;
    el.classList.add("run");
    clearTimeout(shutdownTimer);
    shutdownTimer = setTimeout(() => {
      const after = el.__after || finish;
      el.__after = null;
      el.hidden = true;
      el.classList.remove("run");
      shutdownRunning = false;
      if (typeof after === "function") after();
    }, SHUTDOWN_MS);
  }
