// シミュレーションを裏で回す Worker。受け取ったレース番号を1つ走らせて結果を返す
importScripts('util.js', 'hull.js', 'body.js', 'env.js', 'phys.js', 'motor.js', 'skill.js', 'tune.js', 'tech.js', 'spin.js', 'band.js', 'wreck.js', 'autopilot.js', 'shibori.js', 'plan.js', 'stick_low.js', 'assist.js', 'wake.js', 'wakemap.js', 'barrier.js', 'course.js', 'lure.js', 'start.js', 'cruise.js', 'foul.js', 'resist.js', 'lineup.js', 'pit.js', 'retire.js', 'think.js', 'sashi1m.js', 'turnline.js', 'entry.js', 'world.js', 'race.js', 'sim.js');
onmessage = function (e) { postMessage(SIM.one(e.data)); };
