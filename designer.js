angular.module('gridApp', []).controller('DesignerController', ['$scope', '$q', '$timeout', function ($scope, $q, $timeout) {
    const vm = this;

    // GitHub's own contribution greens, so the preview matches the real graph.
    const LIGHT_COLOURS = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39'];
    const DARK_COLOURS = ['#161b22', '#0e4429', '#006d32', '#26a641', '#39d353'];

    vm.darkMode = window.matchMedia('(prefers-color-scheme: dark)').matches;
    vm.colours = vm.darkMode ? DARK_COLOURS : LIGHT_COLOURS;

    vm.toggleDarkMode = function () {
        vm.darkMode = !vm.darkMode;
        vm.colours = vm.darkMode ? DARK_COLOURS : LIGHT_COLOURS;
    };

    // Dates are kept at midday local time, so BST doesn't mess anything up ie pushing commits to another day
    const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const DEFAULT_WIDTH = 52;

    function atNoon(date) {
        return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12, 0, 0);
    }

    function addDays(date, days) {
        const result = new Date(date);
        result.setDate(result.getDate() + days);
        return result;
    }

    function toYmd(date) {
        const pad = n => String(n).padStart(2, '0');
        return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    // As on a profile: the last column is the most recent complete week.
    function lastTwelveMonthsStart() {
        const today = atNoon(new Date());
        return addDays(today, -today.getDay() - 7 * DEFAULT_WIDTH);
    }

    // Ignores half-typed dates (e.g. year 0202 while typing 2026).
    function isUsableDate(date) {
        return date instanceof Date && !isNaN(date) && date.getFullYear() >= 1970 && date.getFullYear() <= 2099;
    }

    //   vm.grid       7 rows (Sunday first) x vm.width weeks, values 0-4
    //   vm.startDate  the Sunday of the first week; every other date follows from it
    //   vm.year       set while showing one calendar year; days in the neighbouring
    //                 years can't be painted. null otherwise.
    vm.width = DEFAULT_WIDTH;
    vm.startDate = lastTwelveMonthsStart();
    vm.year = null;
    vm.grid = [];
    vm.days = [0, 1, 2, 3, 4, 5, 6];

    vm.dateOf = (week, day) => addDays(vm.startDate, week * 7 + day);
    vm.isOutsideYear = (week, day) => vm.year !== null && vm.dateOf(week, day).getFullYear() !== vm.year;

    vm.designerWidth = () => Math.max(vm.width * 20, 640);

    // Every change to the design goes through here, so the squares, the text
    // and the dates always agree. Anything that isn't 0-4, and any day outside
    // vm.year, becomes 0.
    vm.setGrid = function (newGrid) {
        vm.weeks = Array.from({ length: vm.width }, (_, week) => week);
        vm.grid = vm.days.map(day => vm.weeks.map(week => {
            const value = newGrid[day]?.[week];
            return [0, 1, 2, 3, 4].includes(value) && !vm.isOutsideYear(week, day) ? value : 0;
        }));
        vm.gridText = '[' + vm.grid.map(row => '[' + row.join(',') + ']').join(',\n') + ']';
        vm.refreshDates();
    };

    // Also run when a date field loses focus, to tidy up a half-typed date.
    vm.refreshDates = function () {
        vm.startInput = new Date(vm.startDate);
        vm.endInput = vm.dateOf(vm.width - 1, 6);
        vm.monthLabels = monthLabels();
    };

    // Like GitHub's: a month's name above the week containing its 1st.
    function monthLabels() {
        const labelDates = vm.weeks.map(week =>
            vm.days.map(day => vm.dateOf(week, day)).find(date => date.getDate() === 1) || null);

        // If the grid starts mid-month, label the first week too, unless the
        // next label is too close to leave room for it.
        if (!labelDates[0] && !labelDates[1] && !labelDates[2]) labelDates[0] = vm.startDate;

        let isFirstLabel = true;
        return labelDates.map((date, week) => {
            if (!date) return '';
            let label = MONTH_NAMES[date.getMonth()];
            // The year goes on the first label and on every January.
            if (isFirstLabel || date.getMonth() === 0) label += " '" + String(date.getFullYear()).slice(2);
            isFirstLabel = false;
            // Drop a label that would hang off the right edge
            // (about 7px per character at this size, 20px per week).
            return week * 20 + label.length * 7 > vm.width * 20 ? '' : label;
        });
    }

    function moveTo(start, width, year) {
        const cutsDrawing = vm.grid.some(row => row.slice(width).some(value => value !== 0));
        if (cutsDrawing && !confirm(`This cuts ${vm.width - width} week(s) off the end of your design. Continue?`)) return false;
        vm.startDate = start;
        vm.width = width;
        vm.year = vm.yearPicker = year;
        vm.setGrid(vm.grid);
        return true;
    }

    vm.useLastTwelveMonths = () => moveTo(lastTwelveMonthsStart(), DEFAULT_WIDTH, null);

    vm.yearOptions = [];
    for (let year = new Date().getFullYear() + 1; year >= 2008; year--) vm.yearOptions.push(year);

    // From the Sunday on or before 1 Jan to the Saturday on or after 31 Dec:
    // 53 weeks, or 54 when 1 Jan is a Saturday in a leap year.
    vm.useYear = function () {
        const year = vm.yearPicker;
        if (!year) return;
        const jan1 = new Date(year, 0, 1, 12, 0, 0);
        const dec31 = new Date(year, 11, 31, 12, 0, 0);
        const start = addDays(jan1, -jan1.getDay());
        const end = addDays(dec31, 6 - dec31.getDay());
        const weeks = (Math.round((end - start) / 86400000) + 1) / 7;
        if (!moveTo(start, weeks, year)) vm.yearPicker = vm.year;  // cancelled: put the picker back
    };

    vm.setStartFromInput = function () {
        if (!isUsableDate(vm.startInput)) return;
        const date = atNoon(vm.startInput);
        moveTo(addDays(date, -date.getDay()), vm.width, null);
    };

    vm.setEndFromInput = function () {
        if (!isUsableDate(vm.endInput)) return;
        const date = atNoon(vm.endInput);
        const saturday = addDays(date, 6 - date.getDay());
        moveTo(addDays(saturday, -(vm.width * 7 - 1)), vm.width, null);
    };

    // Squares keep their dates: a week added or removed at the start moves
    // the start date rather than shifting the drawing. At the end, setGrid
    // pads or trims by itself.
    vm.addWeek = function (side) {
        vm.year = vm.yearPicker = null;
        vm.width++;
        if (side === 'start') {
            vm.startDate = addDays(vm.startDate, -7);
            vm.setGrid(vm.grid.map(row => [0, ...row]));
        } else {
            vm.setGrid(vm.grid);
        }
    };

    vm.removeWeek = function (side) {
        vm.year = vm.yearPicker = null;
        vm.width--;
        if (side === 'start') {
            vm.startDate = addDays(vm.startDate, 7);
            vm.setGrid(vm.grid.map(row => row.slice(1)));
        } else {
            vm.setGrid(vm.grid);
        }
    };

    vm.shades = [0, 1, 2, 3, 4];
    vm.shade = 2;

    function paintSquare(day, week, shade) {
        if (vm.isOutsideYear(week, day) || vm.grid[day][week] === shade) return;
        vm.grid[day][week] = shade;
        vm.setGrid(vm.grid);
    }

    const gridElement = document.querySelector('.design-grid');
    let stroke = null;

    // Found by position, as touch sends every event to the square the drag started on.
    function squareAt(event) {
        const square = document.elementFromPoint(event.clientX, event.clientY)?.closest('.square');
        if (!square || !gridElement.contains(square)) return null;
        return { day: Number(square.dataset.day), week: Number(square.dataset.week) };
    }

    // A quick drag skips squares between pointer events.
    function paintLine(from, to, shade) {
        const steps = Math.max(Math.abs(to.day - from.day), Math.abs(to.week - from.week));
        for (let i = 1; i <= steps; i++) {
            paintSquare(Math.round(from.day + (to.day - from.day) * i / steps),
                        Math.round(from.week + (to.week - from.week) * i / steps), shade);
        }
    }

    gridElement.addEventListener('pointerdown', function (event) {
        if (event.button !== 0 && event.button !== 2) return;
        const square = squareAt(event);
        if (!square) return;
        event.preventDefault();
        stroke = { shade: event.button === 2 ? 0 : vm.shade, ...square };
        $scope.$apply(() => paintSquare(square.day, square.week, stroke.shade));
    });

    document.addEventListener('pointermove', function (event) {
        if (!stroke) return;
        const square = squareAt(event);
        if (!square || (square.day === stroke.day && square.week === stroke.week)) return;
        $scope.$apply(() => paintLine(stroke, square, stroke.shade));
        Object.assign(stroke, square);
    });

    const endStroke = () => { stroke = null; };
    document.addEventListener('pointerup', endStroke);
    document.addEventListener('pointercancel', endStroke);

    gridElement.addEventListener('contextmenu', event => event.preventDefault());

    document.addEventListener('keydown', function (event) {
        const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName);
        if (typing || event.ctrlKey || event.metaKey || event.altKey) return;
        if (['0', '1', '2', '3', '4'].includes(event.key)) {
            $scope.$apply(() => { vm.shade = Number(event.key); });
        }
    });

    vm.density = 50;
    vm.randomise = function () {
        const chance = vm.density / 100;
        vm.setGrid(vm.grid.map(row => row.map(() =>
            Math.random() < chance ? 1 + Math.floor(Math.random() * 4) : 0)));
    };

    vm.clear = function () {
        const hasDrawing = vm.grid.some(row => row.some(value => value !== 0));
        if (hasDrawing && confirm("Clear every square? This can't be undone.")) vm.setGrid([]);
    };

    vm.textError = '';

    // The width becomes the longest pasted row, so a 53-week design can be pasted in.
    vm.applyText = function () {
        let parsed;
        try { parsed = JSON.parse(vm.gridText); } catch {}
        if (!Array.isArray(parsed) || !parsed.some(Array.isArray)) {
            vm.textError = "That isn't a grid. It should look like [[0,1,...],[...],...] with 7 rows.";
            return;
        }
        vm.textError = '';
        const longestRow = Math.max(...parsed.map(row => Array.isArray(row) ? row.length : 0));
        if (longestRow > 0 && longestRow !== vm.width) {
            vm.year = vm.yearPicker = null;
            vm.width = longestRow;
        }
        vm.setGrid(parsed);
    };

    // $q and $timeout (rather than plain promises and setTimeout) make Angular update the button.
    vm.copied = false;
    vm.copyText = function () {
        $q.when(navigator.clipboard.writeText(vm.gridText))
            .then(() => { vm.copied = true; return $timeout(1500); })
            .then(() => { vm.copied = false; });
    };

    // One number, "most commits in a busy day", sets the step between shades,
    // so painted days stand out above the user's real ones. 10 gives 25/50/75/100.
    vm.busyDay = 10;
    vm.commitLevels = function () {
        if (!Number.isInteger(vm.busyDay) || vm.busyDay < 0 || vm.busyDay > 100) return null;
        const step = Math.max(25, vm.busyDay + 1);
        return [0, step, step * 2, step * 3, step * 4];
    };

    vm.totalCommits = function () {
        const levels = vm.commitLevels();
        if (!levels) return 0;
        return vm.grid.flat().reduce((sum, value) => sum + levels[value], 0);
    };

    // Clone URLs only: https://, ssh:// or git@host:path.
    vm.repoUrl = '';
    vm.isRepoUrlValid = function () {
        return !vm.repoUrl || /^(https:\/\/[^\s\/]+\/\S+|ssh:\/\/\S+|git@[^\s:]+:\S+)$/.test(vm.repoUrl);
    };

    vm.canExport = () => vm.commitLevels() !== null && vm.isRepoUrlValid();

    vm.exportGrid = function () {
        const settings = { start: toYmd(vm.startDate), levels: vm.commitLevels() };
        if (vm.repoUrl) settings.repo = vm.repoUrl;
        const file = new Blob([buildPaintBat(vm.grid, settings)], { type: 'application/octet-stream' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = 'paint-grid.bat';
        link.click();
        URL.revokeObjectURL(link.href);
    };

    vm.setGrid([]);
}]);
