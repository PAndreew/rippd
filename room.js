// Star topology: the host assigns seats, which become fixed when play starts.
// A guest has only one connection. Data from a guest never supplies its seat.
export function createRoom({ guest, limit, start, receive, update, stop }) {
  const channels = [];
  let seat = 0,
    count = 1,
    playing = false,
    ended = false;
  function send(data, from = 0) {
    if (ended) return;
    channels.forEach((c, i) => {
      if (c.open && (guest || i + 1 !== from))
        c.send(guest ? data : { from, data });
    });
  }
  function enter(seed) {
    playing = true;
    start({ guest, send, seed, seat, count });
  }
  function roster() {
    count = channels.length + 1;
    update(count, 0);
    channels.forEach((c, i) => c.send({ count, seat: i + 1 }));
  }
  function launch() {
    if (guest || playing || ended || count < 2 || channels.some((c) => !c.open))
      return;
    const seed = crypto.getRandomValues(new Uint32Array(1))[0];
    channels.forEach((c) => c.send({ seed }));
    enter(seed);
  }
  function connect(c) {
    if (ended) return c.close();
    const timeout = setTimeout(() => {
      if (guest && !ended)
        stop("Could not connect. Check the invite or try another network.");
      c.close();
    }, 20000);
    function leave() {
      clearTimeout(timeout);
      if (ended) return;
      if (guest) return stop();
      const index = channels.indexOf(c);
      if (index < 0) return;
      if (playing)
        return stop(
          `Player ${index + 2} left the match. Create a new invite to play again.`,
        );
      channels.splice(index, 1);
      roster();
    }
    c.on("error", leave);
    c.on("close", leave);
    c.on("open", () => {
      if (ended) return c.close();
      if (!guest) clearTimeout(timeout);
      if (!guest && (playing || channels.length >= limit - 1)) {
        c.send({ rejected: playing ? "started" : "full" });
        return;
      }
      channels.push(c);
      if (!guest) roster();
    });
    c.on("data", (packet) => {
      if (ended) return;
      if (guest) {
        if (playing) {
          if (
            Number.isInteger(packet?.from) &&
            packet.from >= 0 &&
            packet.from < count &&
            packet.from !== seat
          )
            receive(packet.data, packet.from);
        } else if (packet?.rejected) {
          clearTimeout(timeout);
          stop(
            packet.rejected === "full"
              ? "This room is full."
              : "This game has already started.",
          );
        } else if (
          Number.isInteger(packet?.count) &&
          packet.count <= limit &&
          Number.isInteger(packet.seat) &&
          packet.seat > 0 &&
          packet.seat < packet.count
        ) {
          clearTimeout(timeout);
          count = packet.count;
          seat = packet.seat;
          update(count, seat);
        } else if (seat && Number.isInteger(packet?.seed)) enter(packet.seed);
      } else if (playing) {
        // Relay only validated moves/poses. Snakez sends authoritative ticks instead.
        const from = channels.indexOf(c) + 1;
        if (from && receive(packet, from) === true) send(packet, from);
      }
    });
  }
  return {
    connect,
    launch,
    roster,
    close() {
      ended = true;
    },
    get connected() {
      return channels.length > 0;
    },
  };
}
