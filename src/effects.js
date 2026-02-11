function initEffects(editorInstance) { // Remove 'export'
    const canvas = document.getElementById('spark-canvas');
    const ctx = canvas.getContext('2d');
    let particles = [];

    function resizeCanvas() {
        // Match the editor's actual size, not the full window.
        const rect = document.getElementById('editor').getBoundingClientRect();
        canvas.width = rect.width;
        canvas.height = rect.height;
    }
    window.addEventListener('resize', resizeCanvas);
    resizeCanvas();

    class Particle {
        constructor(x, y, color) {
            this.x = x;
            this.y = y;
            this.color = color;
            this.size = Math.random() * 3 + 1;
            this.speedX = (Math.random() - 0.5) * 6;
            this.speedY = (Math.random() - 0.5) * 6;
            this.life = 1;
            this.decay = Math.random() * 0.05 + 0.02;
        }
        update() {
            this.x += this.speedX;
            this.y += this.speedY;
            this.life -= this.decay;
        }
        draw() {
            ctx.fillStyle = this.color;
            ctx.globalAlpha = this.life;
            ctx.fillRect(this.x, this.y, this.size, this.size);
        }
    }

    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        particles.forEach((p, i) => {
            p.update();
            p.draw();
            if (p.life <= 0) particles.splice(i, 1);
        });
        requestAnimationFrame(animate);
    }
    animate();

    editorInstance.onDidChangeModelContent((e) => {
        const pos = editorInstance.getPosition();
        const coords = editorInstance.getScrolledVisiblePosition(pos);
        if (coords) {
            // Adjust coordinates based on where the editor is on screen
            for (let i = 0; i < 8; i++) {
                particles.push(new Particle(coords.left, coords.top, "#ffffff"));
            }
        }
    });

}