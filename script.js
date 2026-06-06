document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const loadingOverlay = document.querySelector('.loading-overlay');
    const loadingText = document.querySelector('.loading-text');
    const navbar = document.querySelector('.navbar');
    const scrollContainer = document.querySelector('.scroll-container');
    const canvasOpening = document.getElementById('canvas-opening');
    const canvasTransition = document.getElementById('canvas-transition');

    const ctxOpening = canvasOpening.getContext('2d');
    const ctxTransition = canvasTransition.getContext('2d');

    // Dynamic frame loading configuration
    const DOWNSAMPLE_FACTOR = 1; // Set to 1 for maximum smoothness/fidelity, 2 or 3 for optimized loading speeds

    function generateFrameList(totalFrames, step) {
        const list = [];
        for (let i = 1; i < totalFrames; i += step) {
            list.push(String(i).padStart(3, '0') + '.png');
        }
        const lastFrame = String(totalFrames).padStart(3, '0') + '.png';
        if (!list.includes(lastFrame)) {
            list.push(lastFrame);
        }
        return list;
    }

    const OPENING_FILENAMES = generateFrameList(158, DOWNSAMPLE_FACTOR);
    const TRANSITION_FILENAMES = generateFrameList(80, DOWNSAMPLE_FACTOR);


    const imagesOpening = [];
    const imagesTransition = [];

    // Preloading trackers
    let loadedCount = 0;
    const totalToLoad = OPENING_FILENAMES.length + TRANSITION_FILENAMES.length;

    // Smooth Scroll Easing (Lerp)
    let targetProgress = 0;
    let currentProgress = 0;
    const LERP_EASE = 0.08; // Buttery scroll factor

    // Preload All Images (Attaching events BEFORE setting src to prevent race conditions on fast/cached loads)
    function preloadImages() {
        return new Promise((resolve) => {
            // Load opening frames
            OPENING_FILENAMES.forEach((filename) => {
                const img = new Image();
                img.onload = onImageLoad;
                img.onerror = onImageError;
                img.src = `assets/opening/${filename}`;
                imagesOpening.push(img);
            });

            // Load transition frames
            TRANSITION_FILENAMES.forEach((filename) => {
                const img = new Image();
                img.onload = onImageLoad;
                img.onerror = onImageError;
                img.src = `assets/transition/${filename}`;
                imagesTransition.push(img);
            });

            function onImageLoad() {
                loadedCount++;
                const percentage = Math.floor((loadedCount / totalToLoad) * 100);
                loadingText.textContent = `Loading ${percentage}%`;

                if (loadedCount === totalToLoad) {
                    onPreloadComplete();
                    resolve();
                }
            }

            function onImageError(e) {
                console.error("Failed to load image:", e.target.src);
                // Continue loading even on errors to avoid site block
                onImageLoad();
            }
        });
    }

    function onPreloadComplete() {
        // Fade out loader
        loadingOverlay.style.opacity = '0';
        setTimeout(() => {
            loadingOverlay.style.display = 'none';
        }, 800);

        // Add loaded class to trigger canvas & hero text fade-in transition
        if (scrollContainer) {
            scrollContainer.classList.add('loaded');
        }

        // Initial draw
        drawFrame(0);
        // Start animation loop
        requestAnimationFrame(animate);
    }

    // Scroll Listener
    window.addEventListener('scroll', () => {
        // 1. Navbar style update
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }

        // 2. Track scroll progress relative to the scroll container
        const rect = scrollContainer.getBoundingClientRect();
        const scrollTop = -rect.top;
        const scrollHeight = rect.height - window.innerHeight;

        // Clamp scroll progress between 0 and 1
        targetProgress = Math.min(Math.max(scrollTop / scrollHeight, 0), 1);
    });

    // Draw image to canvas (stretching/cropping is handled smoothly by CSS object-fit: cover)
    function drawZoomedImage(ctx, img, canvas) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    }

    // Draw frame on canvas
    function drawFrame(progress) {
        // Section boundaries
        const introEnd = 0.15; // 0% to 15% is the Lid Opening
        const transitionEnd = 0.85; // 15% to 85% is the Disassembly/Reassembly

        // Calculate and apply cross-fade opacities
        const fadeStart = 0.13;
        const fadeEnd = 0.17;

        if (progress < fadeStart) {
            canvasOpening.style.opacity = '1';
            canvasTransition.style.opacity = '0';
        } else if (progress > fadeEnd) {
            canvasOpening.style.opacity = '0';
            canvasTransition.style.opacity = '1';
        } else {
            const ratio = (progress - fadeStart) / (fadeEnd - fadeStart);
            canvasOpening.style.opacity = String(1 - ratio);
            canvasTransition.style.opacity = String(ratio);
        }

        // 1. Draw Opening sequence (0% to 15%)
        if (progress <= fadeEnd) {
            const relativeProgress = Math.min(progress / introEnd, 1);
            const frameIndex = Math.floor(relativeProgress * (imagesOpening.length - 1));
            const img = imagesOpening[frameIndex];
            if (img && img.complete) {
                drawZoomedImage(ctxOpening, img, canvasOpening);
            }
        }

        // 2. Draw Transition sequence (15% to 85%)
        if (progress >= fadeStart) {
            let relativeProgress = (progress - introEnd) / (transitionEnd - introEnd);
            relativeProgress = Math.min(Math.max(relativeProgress, 0), 1);
            const frameIndex = Math.floor(relativeProgress * (imagesTransition.length - 1));
            const img = imagesTransition[frameIndex];
            if (img && img.complete) {
                drawZoomedImage(ctxTransition, img, canvasTransition);
            }
        }

        // Update active text overlays based on progress
        updateStoryBeats(progress);
        updateNavbarActive(progress);
    }

    // Story Beats active states
    function updateStoryBeats(progress) {
        const beatsRanges = [
            { id: 'beat-hero', start: 0.0, end: 0.15 },
            { id: 'beat-reveal', start: 0.20, end: 0.38 },
            { id: 'beat-m5', start: 0.42, end: 0.60 },
            { id: 'beat-display', start: 0.65, end: 0.82 }
        ];

        beatsRanges.forEach(beat => {
            const el = document.getElementById(beat.id);
            if (el) {
                if (progress >= beat.start && progress <= beat.end) {
                    el.classList.add('active');
                } else {
                    el.classList.remove('active');
                }
            }
        });
    }

    // Update navbar active link
    function updateNavbarActive(progress) {
        const links = document.querySelectorAll('.navbar-links a');
        links.forEach(l => l.classList.remove('active'));

        // Identify active link based on viewport positions of sections, falling back to scrolly progress
        let activeKey = '';
        const specsSection = document.getElementById('specs');
        const m5GridEl = document.getElementById('m5-grid');
        const buySection = document.getElementById('buy');

        if (buySection && buySection.getBoundingClientRect().top <= window.innerHeight / 2) {
            activeKey = 'buy';
        } else if (specsSection && specsSection.getBoundingClientRect().top <= window.innerHeight / 2) {
            activeKey = 'specs';
        } else if (m5GridEl && m5GridEl.getBoundingClientRect().top <= window.innerHeight / 2) {
            activeKey = 'm5-grid';
        } else {
            if (progress >= 0.0 && progress < 0.18) {
                activeKey = 'overview';
            } else if (progress >= 0.18 && progress < 0.38) {
                activeKey = 'design';
            } else if (progress >= 0.38 && progress < 0.62) {
                activeKey = 'performance';
            }
            // Specs beat is scrollytelling Beat 4 (0.65 - 0.82)
            // But if the user scrolled past to the specs section itself, it handles it above
        }

        if (activeKey) {
            const activeLink = document.querySelector(`.navbar-links a[href="#${activeKey}"]`);
            if (activeLink) {
                activeLink.classList.add('active');
            }
        }
    }

    // Scroll handling for navbar buttons
    const progressMap = {
        'overview': 0.05,
        'design': 0.28,
        'performance': 0.50
    };

    function scrollToProgress(progress) {
        const rect = scrollContainer.getBoundingClientRect();
        const scrollContainerTop = window.scrollY + rect.top;
        const scrollHeight = scrollContainer.offsetHeight - window.innerHeight;
        const targetY = scrollContainerTop + progress * scrollHeight;
        
        window.scrollTo({
            top: targetY,
            behavior: 'smooth'
        });
    }

    document.querySelectorAll('.navbar-links a, .navbar-cta, .navbar-logo').forEach(link => {
        link.addEventListener('click', (e) => {
            const href = link.getAttribute('href');
            
            if (href === '#m5-grid' || href === '#specs' || href === '#buy') {
                e.preventDefault();
                const targetEl = document.getElementById(href.substring(1));
                if (targetEl) {
                    targetEl.scrollIntoView({ behavior: 'smooth' });
                }
                return;
            }
            
            if (href === '#') {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }

            const targetKey = href.substring(1); // remove '#'
            if (progressMap.hasOwnProperty(targetKey)) {
                e.preventDefault();
                const targetP = progressMap[targetKey];
                scrollToProgress(targetP);
            }
        });
    });

    // Buttery smooth animation update loop
    function animate() {
        const diff = targetProgress - currentProgress;
        
        // Only redraw if there is a meaningful scroll change
        if (Math.abs(diff) > 0.0001) {
            currentProgress += diff * LERP_EASE;
            drawFrame(currentProgress);
        }

        requestAnimationFrame(animate);
    }

    // Window resize handler to maintain aspect ratio
    function handleResize() {
        // Since we use standard 1920x1080 and CSS object-fit: contain,
        // it scales automatically and preserves aspect ratio.
    }

    window.addEventListener('resize', handleResize);
    handleResize();

    // Start preloading images
    preloadImages();
});
