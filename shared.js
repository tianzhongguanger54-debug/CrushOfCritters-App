
// =====================================================
// Crush Of Critters
// Shared calculation module
// =====================================================

(function (root) {
  "use strict";

  const JST = "Asia/Tokyo";
  const HOUR = 60 * 60 * 1000;
  const DAY = 24 * HOUR;

  function getJSTParts(date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: JST,
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    }).formatToParts(date);

    const result = {};
    for (const part of parts) {
      if (part.type !== "literal") {
        result[part.type] = Number(part.value);
      }
    }
    return result;
  }

  function getJSTMinutes(date) {
    const p = getJSTParts(date);
    return p.hour * 60 + p.minute;
  }

  function getTimeBand(date = new Date(), config) {
    if (!config || !config.timeBands) return "day";

    const hour = getJSTParts(date).hour;
    const bands = config.timeBands;

    for (const [name, range] of Object.entries(bands)) {
      if (range.start < range.end) {
        if (hour >= range.start && hour < range.end) return name;
      } else {
        if (hour >= range.start || hour < range.end) return name;
      }
    }

    return "day";
  }

  function getCycle(info, date = new Date()) {
    if (!info || !info.names || !info.names.length) return null;

    const anchor = new Date(info.anchor);
    const cycleMs = (info.cycleDays || 1) * DAY;
    const elapsed = date.getTime() - anchor.getTime();
    const cycleNumber = Math.floor(elapsed / cycleMs);
    const index = ((cycleNumber + (info.anchorIndex || 0)) % info.names.length
      + info.names.length) % info.names.length;

    const start = new Date(anchor.getTime() + cycleNumber * cycleMs);
    const end = new Date(start.getTime() + cycleMs);

    return {
      name: info.names[index],
      index,
      start,
      end,
      remainingMs: Math.max(0, end.getTime() - date.getTime())
    };
  }

  function getMainEvent(config, date = new Date()) {
    return getCycle(config.events.main, date);
  }

  function getPaidEvent(config, date = new Date()) {
    return getCycle(config.events.paid, date);
  }

  function getWeeklyBuff(config, date = new Date()) {
    return getCycle(config.events.weeklyBuff, date);
  }

  function getBossRally(config, date = new Date()) {
    return getCycle(config.events.bossRally, date);
  }

  
function getZombieRush(config, date = new Date()) {
  const settings = config.events.zombieRush;
  const duration = settings.durationHours * 60 * 60 * 1000;

  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);

  const values = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      values[part.type] = Number(part.value);
    }
  }

  const todayJST = Date.UTC(
    values.year,
    values.month - 1,
    values.day
  ) - 9 * 60 * 60 * 1000;

  for (let offset = -1; offset <= 0; offset++) {
    const jstMidnightUTC = todayJST + offset * 24 * 60 * 60 * 1000;

    for (const hour of settings.hours) {
      const start = new Date(
        jstMidnightUTC + hour * 60 * 60 * 1000
      );
      const end = new Date(start.getTime() + duration);

      if (date >= start && date < end) {
        return {
          active: true,
          start,
          end,
          remainingMs: end.getTime() - date.getTime()
        };
      }
    }
  }

  return {
    active: false,
    start: null,
    end: null,
    remainingMs: 0
  };
}


  function parseClock(value) {
    const parts = value.split(":").map(Number);
    return parts[0] * 60 + parts[1];
  }

  function getHeaderAlert(config, date = new Date()) {
    const now = getJSTMinutes(date);
    const alerts = config.alerts || [];

    for (const alert of alerts) {
      const start = parseClock(alert.start);
      const end = parseClock(alert.end);

      if (now >= start && now < end) {
        const target = parseClock(alert.target);
        let remainingMinutes = target - now;

        if (remainingMinutes < 0) remainingMinutes += 24 * 60;

        const targetDate = new Date(date);
        const currentJST = getJSTParts(date);
        const currentJSTMinutes =
          currentJST.hour * 60 + currentJST.minute;

        let diffMinutes = target - currentJSTMinutes;
        if (diffMinutes < 0) diffMinutes += 24 * 60;

        const targetTime = new Date(date.getTime() + diffMinutes * 60000);
        const remainingMs = Math.max(0, targetTime.getTime() - date.getTime());

        return {
          text: alert.text,
          target: alert.target,
          remainingMs
        };
      }
    }

    return null;
  }

  function formatCountdown(ms) {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    const pad = n => String(n).padStart(2, "0");

    if (days > 0) {
      return `${days}日 ${pad(hours)}:${pad(minutes)}`;
    }

    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }


function getSnapshot(config, date = new Date()) {
  const main = getMainEvent(config, date);
  const paid = getPaidEvent(config, date);
  const buff = getWeeklyBuff(config, date);
  const boss = getBossRally(config, date);
  const zombie = getZombieRush(config, date);
  const alert = getHeaderAlert(config, date);

  function getNext(info, current) {
    if (!info || !current) return null;

    const nextIndex = (current.index + 1) % info.names.length;
    const nextStart = current.end;

    return {
      name: info.names[nextIndex],
      index: nextIndex,
      start: nextStart
    };
  }

  function formatStart(date) {
    return new Intl.DateTimeFormat("ja-JP", {
      timeZone: "Asia/Tokyo",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).format(date);
  }

  const nextMain = getNext(config.events.main, main);
  const nextPaid = getNext(config.events.paid, paid);

  return {
    timeBand: getTimeBand(date, config),
    mainEvent: main,
    nextMainEvent: nextMain,
    paidEvent: paid,
    nextPaidEvent: nextPaid,
    weeklyBuff: buff,
    bossRally: boss,
    zombieRush: zombie,
    headerAlert: alert,
    countdown: {
      mainEvent: main ? formatCountdown(main.remainingMs) : null,
      paidEvent: paid ? formatCountdown(paid.remainingMs) : null,
      weeklyBuff: buff ? formatCountdown(buff.remainingMs) : null,
      bossRally: boss ? formatCountdown(boss.remainingMs) : null,
      zombieRush: zombie.active
        ? formatCountdown(zombie.remainingMs)
        : null
    },
    nextStart: {
      mainEvent: nextMain ? formatStart(nextMain.start) : null,
      paidEvent: nextPaid ? formatStart(nextPaid.start) : null
    }
  };
}


  const COC = {
    getTimeBand,
    getMainEvent,
    getPaidEvent,
    getWeeklyBuff,
    getBossRally,
    getZombieRush,
    getHeaderAlert,
    formatCountdown,
    getSnapshot
  };

  root.COC = COC;

  if (typeof module !== "undefined" && module.exports) {
    module.exports = COC;
  }

})(typeof globalThis !== "undefined" ? globalThis : this);
