// Runs in the web version before the game starts.
(function () {
	'use strict';

	// An iPhone set to silent also mutes web pages. "playback" asks it to play
	// the game sound anyway, like music.
	function allowSound() {
		try {
			if (navigator.audioSession) {
				navigator.audioSession.type = 'playback';
			}
		} catch (e) { /* Older phones do not know this setting. */ }
	}
	allowSound();

	// Remember every sound output, and wake it on each tap. Phones start it
	// asleep and put it to sleep again, for example after a call.
	var outputs = [];
	['AudioContext', 'webkitAudioContext'].forEach(function (name) {
		var Original = window[name];
		if (!Original) {
			return;
		}
		window[name] = new Proxy(Original, {
			construct: function (target, args) {
				var output = Reflect.construct(target, args);
				outputs.push(output);
				return output;
			},
		});
	});
	function wake() {
		allowSound();
		outputs.forEach(function (output) {
			if (output.state !== 'running') {
				output.resume();
			}
		});
	}
	['touchend', 'pointerup', 'click', 'keydown'].forEach(function (name) {
		window.addEventListener(name, wake, true);
	});
	document.addEventListener('visibilitychange', function () {
		if (!document.hidden) {
			wake();
		}
	});

	// Ask the browser to keep the saved progress and high scores.
	window.addEventListener('pointerup', function () {
		if (navigator.storage && navigator.storage.persist) {
			navigator.storage.persist().catch(function () {});
		}
	}, { once: true });

	// Show a new version at once instead of on the next visit.
	if ('serviceWorker' in navigator) {
		var hadVersion = Boolean(navigator.serviceWorker.controller);
		var begin = Date.now();
		navigator.serviceWorker.addEventListener('controllerchange', function () {
			if (hadVersion && Date.now() - begin < 30000) {
				window.location.reload();
			}
		});
	}

	// Sound check: open the page with ?ton at the end of the address.
	if (window.location.search.indexOf('ton') >= 0) {
		var meters = [];
		var connect = AudioNode.prototype.connect;
		AudioNode.prototype.connect = function (target) {
			if (target instanceof AudioDestinationNode && !this.isMeter) {
				var meter = this.context.createAnalyser();
				meters.push(meter);
				connect.call(this, meter);
			}
			return connect.apply(this, arguments);
		};
		window.addEventListener('load', function () {
			var box = document.createElement('div');
			box.id = 'ton';
			box.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9;padding:8px;background:#000c;color:#fff;font:14px sans-serif;pointer-events:none';
			document.body.appendChild(box);
			setInterval(function () {
				var level = 0;
				meters.forEach(function (meter) {
					var data = new Uint8Array(meter.fftSize);
					meter.getByteTimeDomainData(data);
					data.forEach(function (value) {
						level = Math.max(level, Math.abs(value - 128));
					});
				});
				box.textContent = 'Ton-Test 2 | Ausgabe: ' + (outputs.map(function (o) { return o.state; }).join(', ') || 'keine')
					+ ' | Pegel: ' + Math.round(level / 1.28) + ' %'
					+ ' | Modus: ' + (navigator.audioSession ? navigator.audioSession.type : 'unbekannt')
					+ ' | ' + ((navigator.userAgent.match(/(iPhone OS|Version)[ /][0-9_.]+/g) || []).join(' '));
			}, 250);
		});
	}
}());
