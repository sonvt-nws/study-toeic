/**
 * Tiến độ lộ trình tính theo BUỔI đã học xong, không theo ngày lịch:
 * buổi hiện tại = buổi đầu tiên còn nhiệm vụ chưa xong. Học vượt hay nghỉ đều không làm lệch lộ trình.
 * Cuối mỗi tuần có bài kiểm tra: chưa đạt thì các tuần sau bị khoá.
 * Kế hoạch tham chiếu: ~1 buổi mỗi ngày kể từ ngày bắt đầu (đặt trong Cài đặt).
 */
import { dayIndexFromStart, localDate } from './store'
import { taskKey } from './tasks'
import { examKey } from './exam'

export function roadmapProgress(roadmap, tasks, startDate) {
  const all = roadmap.weeks.flatMap((w) => w.days.map((d) => ({ w, d, keys: d.tasks.map((t, i) => taskKey(d.day, i, t)) })))
  const done = (x) => x.keys.every((k) => tasks[k])
  const finishedAt = (x) => Math.max(...x.keys.map((k) => tasks[k] || 0))
  const todayStr = localDate()
  const doneDays = all.filter(done)
  // tuần đầu tiên chưa đạt bài kiểm tra = tuần cao nhất đang được mở
  const gate = roadmap.weeks.find((w) => w.exam && !tasks[examKey(w.week)])
  const openWeek = gate ? gate.week : roadmap.weeks.length
  const cur = all.find((x) => !done(x)) || null
  const elapsed = dayIndexFromStart(startDate) // số ngày đã qua kể từ ngày bắt đầu
  const end = new Date(startDate + 'T00:00:00'); end.setDate(end.getDate() + all.length - 1)
  const doneToday = doneDays.filter((x) => localDate(new Date(finishedAt(x))) === todayStr).length
  const left = all.length - doneDays.length
  // số buổi lẽ ra đã xong: mỗi ngày đã qua 1 buổi, cộng buổi hôm nay nếu hôm nay đã học
  const plan = Math.max(0, Math.min(all.length, elapsed + (doneToday ? 1 : 0)))
  // nếu từ nay mỗi ngày 1 buổi (hôm nay chưa học thì tính cả hôm nay)
  const eta = new Date(); eta.setDate(eta.getDate() + left - (doneToday ? 0 : 1))
  return {
    all,
    total: all.length,
    cur,
    doneCount: doneDays.length,
    doneToday,
    openWeek,
    isLocked: (week) => week > openWeek,
    passedWeeks: roadmap.weeks.filter((w) => tasks[examKey(w.week)]).length,
    isDone: (day) => done(all[day - 1]),
    taskTotal: all.reduce((a, x) => a + x.keys.length, 0),
    taskDone: all.reduce((a, x) => a + x.keys.filter((k) => tasks[k]).length, 0),
    started: elapsed >= 0,
    ahead: doneDays.length - plan, // > 0: nhanh hơn kế hoạch, < 0: chậm hơn
    planEnd: localDate(end),
    eta: left ? localDate(eta) : null,
  }
}
