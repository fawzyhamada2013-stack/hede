document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('gameCanvas');
    const ctx = canvas.getContext('2d');
    const timerDisplay = document.getElementById('timer');
    const freeCountDisplay = document.getElementById('free-count');
    const overlay = document.getElementById('overlay');
    const resultMessage = document.getElementById('result-message');
    const btnRestart = document.getElementById('btn-restart');

    let gameActive = true;
    let timeRemaining = 60;
    let timerInterval;

    // الخريطة: أماكن الاستغباء الكرتونية (العوائق)
    const obstacles = [
        { x: 50, y: 100, width: 60, height: 60, type: 'tree', label: '🌳' },
        { x: 280, y: 100, width: 70, height: 50, type: 'house', label: '🏠' },
        { x: 50, y: 320, width: 60, height: 50, type: 'bush', label: '🌿' },
        { x: 280, y: 320, width: 60, height: 60, type: 'car', label: '🚗' }
    ];

    // صندوق الحجز (السجن)
    const cage = { x: 175, y: 220, width: 50, height: 50 };

    // مصفوفة الشخصيات الكرتونية
    let characters = [];
    let player;
    let seeker;

    class Character {
        constructor(x, y, color, isPlayer, isSeeker, name) {
            this.x = x;
            this.y = y;
            this.radius = 12;
            this.color = color;
            this.isPlayer = isPlayer;
            this.isSeeker = isSeeker;
            this.name = name;
            this.isCaged = false;
            this.speed = isSeeker ? 2.2 : 2.0; // الباحث أسرع قليلاً تماشياً مع قواعد التحدي
        }

        draw() {
            ctx.save();
            // رسم الشخصية على شكل كرتوني مبسط (رأس وجسد مرن وليس شكلاً هندسياً جامداً)
            if (this.isCaged) {
                ctx.globalAlpha = 0.6; // تقليل الشفافية داخل الصندوق
            }
            
            // رسم الجسد الكرتوني (عباءة أو قميص مائل)
            ctx.fillStyle = this.color;
            ctx.beginPath();
            ctx.moveTo(this.x - this.radius, this.y + this.radius);
            ctx.lineTo(this.x + this.radius, this.y + this.radius);
            ctx.lineTo(this.x, this.y - this.radius/2);
            ctx.closePath();
            ctx.fill();

            // رسم الرأس الكروي الكرتوني
            ctx.fillStyle = '#ffdbac'; 
            ctx.beginPath();
            ctx.arc(this.x, this.y - this.radius/2, this.radius/1.5, 0, Math.PI * 2);
            ctx.fill();

            // رسم قبعة للباحث لتمييزه إدراكياً
            if (this.isSeeker) {
                ctx.fillStyle = '#c0392b';
                ctx.beginPath();
                ctx.arc(this.x, this.y - this.radius, this.radius/2, Math.PI, 0);
                ctx.fill();
            }

            // رسم العينين
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(this.x - 3, this.y - 6, 1.5, 0, Math.PI * 2);
            ctx.arc(this.x + 3, this.y - 6, 1.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        }

        move(dx, dy) {
            if (this.isCaged) return;
            
            let nextX = this.x + dx;
            let nextY = this.y + dy;

            // حماية الحدود الفراغية للملعب
            if (nextX - this.radius < 0 || nextX + this.radius > canvas.width) dx = 0;
            if (nextY - this.radius < 0 || nextY + this.radius > canvas.height) dy = 0;

            // حماية التصادم مع أماكن الاستغباء الكرتونية
            obstacles.forEach(obs => {
                if (nextX + this.radius > obs.x && nextX - this.radius < obs.x + obs.width &&
                    nextY + this.radius > obs.y && nextY - this.radius < obs.y + obs.height) {
                    dx = 0;
                    dy = 0;
                }
            });

            this.x += dx;
            this.y += dy;
        }
    }

    function initGame() {
        gameActive = true;
        timeRemaining = 60;
        timerDisplay.textContent = timeRemaining;
        overlay.classList.add('hidden');

        // تحديد الشخصيات عشوائياً بناءً على طلبك
        // نظام المحاكاة يختار باحثاً واحداً بشكل عشوائي من بين 4 شخصيات
        const seekerIndex = Math.floor(Math.random() * 4);

        characters = [
            new Character(30, 30, '#3498db', true, false, 'اللاعب (أنت)'),
            new Character(370, 30, '#9b59b6', false, false, 'كرتون 1'),
            new Character(30, 470, '#f1c40f', false, false, 'كرتون 2'),
            new Character(370, 470, '#e67e22', false, false, 'كرتون 3')
        ];

        // تطبيق التحديد العشوائي للباحث
        characters[seekerIndex].isSeeker = true;
        characters[seekerIndex].color = '#e74c3c'; // اللون الأحمر للباحث
        characters[seekerIndex].isPlayer = false; // الباحث دائماً هو الكمبيوتر بناءً على طلبك الجديد

        player = characters.find(c => c.isPlayer) || characters[0];
        seeker = characters.find(c => c.isSeeker);

        // إعادة تعيين أعداد الأحرار
        updateFreeCount();

        // بدء المؤقت الزمني المعرفي
        clearInterval(timerInterval);
        timerInterval = setInterval(() => {
            if (!gameActive) return;
            timeRemaining--;
            timerDisplay.textContent = timeRemaining;

            if (timeRemaining <= 0) {
                endGame(true); // فوز الأشخاص إذا انتهت الـ 60 ثانية
            }
        }, 1000);
    }

    function updateFreeCount() {
        const freeOnes = characters.filter(c => !c.isSeeker && !c.isCaged).length;
        freeCountDisplay.textContent = freeOnes;
        if (freeOnes === 0) {
            endGame(false); // خسارة إذا تم الإمساك بالجميع
        }
    }

    // محاكاة حركة الذكاء الاصطناعي للأشخاص الهاربين والباحث
    function updateAI() {
        characters.forEach(char => {
            if (char.isSeeker) {
                // الباحث يطارد أقرب شخص حر (تحليل فراغي ذكي)
                let target = null;
                let minDist = Infinity;
                characters.forEach(t => {
                    if (!t.isSeeker && !t.isCaged) {
                        let dist = Math.hypot(t.x - char.x, t.y - char.y);
                        if (dist < minDist) { minDist = dist; target = t; }
                    }
                });

                if (target) {
                    let angle = Math.atan2(target.y - char.y, target.x - char.x);
                    char.move(Math.cos(angle) * char.speed, Math.sin(angle) * char.speed);

                    // إذا أمسك الباحث بشخص
                    if (minDist < char.radius + target.radius) {
                        target.isCaged = true;
                        target.x = cage.x + cage.width / 2;
                        target.y = cage.y + cage.height / 2;
                        updateFreeCount();
                    }
                }
            } else if (!char.isPlayer && !char.isCaged) {
                // الكرتون الذي يتحكم فيه الكمبيوتر يهرب من الباحث ويحاول إنقاذ المسجونين
                let distToSeeker = Math.hypot(seeker.x - char.x, seeker.y - char.y);
                let cagedChar = characters.find(c => c.isCaged);

                if (cagedChar && distToSeeker > 100) {
                    // إذا كان هناك مسجون والباحث بعيد، اذهب لإنقاذه
                    let angle = Math.atan2(cage.y + 25 - char.y, cage.x + 25 - char.x);
                    char.move(Math.cos(angle) * char.speed, Math.sin(angle) * char.speed);
                } else {
                    // الهروب العشوائي الذكي من الباحث
                    let angle = Math.atan2(char.y - seeker.y, char.x - seeker.x);
                    char.move(Math.cos(angle) * char.speed, Math.sin(angle) * char.speed);
                }
            }
        });

        // آلية الإنقاذ: إذا لمس أي شخص حر (اللاعب أو الكرتون الذكي) صندوق الحجز
        characters.forEach(char => {
            if (!char.isSeeker && !char.isCaged) {
                // التحقق من ملامسة أبعاد صندوق الحجز
                if (char.x + char.radius > cage.x && char.x - char.radius < cage.x + cage.width &&
                    char.y + char.radius > cage.y && char.y - char.radius < cage.y + cage.height) {
                    
                    // إطلاق سراح الجميع
                    characters.forEach(c => {
                        if (c.isCaged) {
                            c.isCaged = false;
                            c.x = cage.x + cage.width / 2;
                            c.y = cage.y + cage.height + 20; // الخروج أسفل الصندوق
                        }
                    });
                    updateFreeCount();
                }
            }
        });
    }

    function endGame(isWin) {
        gameActive = false;
        clearInterval(timerInterval);
        overlay.classList.remove('hidden');
        if (isWin) {
            resultMessage.textContent = "لقد فزت! 🎉 نجحت في الصمود والمحاورة الفراغية لمدة 60 ثانية.";
            resultMessage.style.color = "#2ecc71";
        } else {
            resultMessage.textContent = "لقد أمشك بك الباحث! 👁️ نجح الكمبيوتر في محاصرة جميع الشخصيات.";
            resultMessage.style.color = "#e74c3c";
        }
    }

    // ربط أزرار التحكم باللمس للهواتف الذكية باللاعب
    const keys = { up: false, down: false, left: false, right: false };
    
    function setupTouchBtn(id, keyProp) {
        const btn = document.getElementById(id);
        btn.addEventListener('touchstart', (e) => { e.preventDefault(); keys[keyProp] = true; }, {passive: false});
        btn.addEventListener('touchend', () => keys[keyProp] = false);
        // دعم الماوس أيضاً للتجربة الإضافية
        btn.addEventListener('mousedown', () => keys[keyProp] = true);
        btn.addEventListener('mouseup', () => keys[keyProp] = false);
    }

    setupTouchBtn('ctrl-up', 'up');
    setupTouchBtn('ctrl-down', 'down');
    setupTouchBtn('ctrl-left', 'left');
    setupTouchBtn('ctrl-right', 'right');

    function handlePlayerMovement() {
        if (player.isCaged) return;
        if (keys.up) player.move(0, -player.speed);
        if (keys.down) player.move(0, player.speed);
        if (keys.left) player.move(-player.speed, 0);
        if (keys.right) player.move(player.speed, 0);
    }

    // الحلقة الرئيسية للرسم والتحديث الحركي (Game Loop)
    function loop() {
        // تنظيف الشاشة
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        // 1. رسم أماكن الاستغباء الكرتونية (الخريطة البسيطة)
        obstacles.forEach(obs => {
            ctx.fillStyle = '#27ae60';
            ctx.fillRect(obs.x, obs.y, obs.width, obs.height);
            ctx.fillStyle = '#fff';
            ctx.font = '20px Arial';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(obs.label, obs.x + obs.width/2, obs.y + obs.height/2);
        });

        // 2. رسم صندوق الحجز (السجن)
        ctx.strokeStyle = '#7f8c8d';
        ctx.lineWidth = 4;
        ctx.strokeRect(cage.x, cage.y, cage.width, cage.height);
        ctx.fillStyle = 'rgba(127, 140, 141, 0.2)';
        ctx.fillRect(cage.x, cage.y, cage.width, cage.height);
        ctx.fillStyle = '#ecf0f1';
        ctx.font = '14px Arial';
        ctx.fillText('📦 الصندوق', cage.x + cage.width/2, cage.y + cage.height/2);

        if (gameActive) {
            handlePlayerMovement();
            updateAI();
        }

        // 3. رسم الشخصيات الكرتونية
        characters.forEach(char => char.draw());

        requestAnimationFrame(loop);
    }

    btnRestart.addEventListener('click', initGame);

    // البدء الفوري للمنظومة
    initGame();
    loop();
});