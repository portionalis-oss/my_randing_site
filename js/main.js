/* main.js */

// Supabase Initialization
const SUPABASE_URL = 'https://jzojwakmwupqydwippab.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imp6b2p3YWttd3VwcXlkd2lwcGFiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkxMjcyNzcsImV4cCI6MjA5NDcwMzI3N30.akEZBYgijQc6J7msMEkCzEZ5N9Y4-Q55U5kNPwXE810';
const _supabase = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

document.addEventListener('DOMContentLoaded', () => {
    // 1. Intersection Observer for Scroll Animations
    const revealElements = document.querySelectorAll('.reveal');
    let currentSession = null;
    
    const revealObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // Once visible, we can stop observing
                revealObserver.unobserve(entry.target);
            }
        });
    }, {
        threshold: 0.1, // Trigger when 10% of element is visible
        rootMargin: '0px 0px -50px 0px'
    });

    revealElements.forEach(el => revealObserver.observe(el));

    const heroBgA = document.querySelector('.hero-bg--a');
    const heroBgB = document.querySelector('.hero-bg--b');
    if (heroBgA && heroBgB) {
        const candidateImages = [
            'hero-slide.jpg?v=3',
            'hero-slide2.jpg?v=3'
        ];

        const toLoadableUrl = (url) => {
            if (typeof url !== 'string') return '';
            return url.includes('://') ? url : encodeURI(url);
        };

        const preload = (url) => new Promise((resolve) => {
            const loadUrl = toLoadableUrl(url);
            const img = new Image();
            img.onload = () => resolve({ url: loadUrl, ok: true });
            img.onerror = () => resolve({ url: loadUrl, ok: false });
            img.src = loadUrl;
        });

        Promise.all(candidateImages.map(preload)).then((results) => {
            const heroImages = results.filter(r => r.ok).map(r => r.url);
            const images = heroImages.length ? heroImages : candidateImages;

            const setBg = (el, url) => {
                const u = toLoadableUrl(url);
                el.style.backgroundImage = `url("${u}")`;
                el.dataset.bgUrl = u;
            };

            const getHoldMs = (url) => {
                const u = String(url || '');
                if (u.includes('hero-slide2')) return 30000;
                return 9000;
            };

            let idx = 0;
            let active = heroBgA;
            let inactive = heroBgB;

            setBg(active, images[idx % images.length]);
            active.style.opacity = '1';
            idx++;

            if (images.length > 1) {
                setBg(inactive, images[idx % images.length]);
                inactive.style.opacity = '0';
                idx++;

                const step = () => {
                    const holdMs = getHoldMs(active.dataset.bgUrl);

                    setTimeout(() => {
                        requestAnimationFrame(() => {
                            inactive.style.opacity = '1';
                            active.style.opacity = '0';
                        });

                        const tmp = active;
                        active = inactive;
                        inactive = tmp;

                        setBg(inactive, images[idx % images.length]);
                        inactive.style.opacity = '0';
                        idx++;

                        step();
                    }, holdMs);
                };

                step();
            } else {
                setBg(inactive, images[0]);
                inactive.style.opacity = '0';
            }
        });
    }

    // 1-1. Fetch and Render Inquiry List
    const inquiryListContainer = document.getElementById('inquiry-list');
    
    async function fetchInquiries() {
        if (!inquiryListContainer) return;

        try {
            const { data, error } = await _supabase
                .from('contact')
                .select('*')
                .order('created_at', { ascending: false });

            if (error) throw error;

            if (data && data.length > 0) {
                inquiryListContainer.innerHTML = data.map(item => {
                    const date = new Date(item.created_at).toLocaleString('ko-KR', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                    });

                    return `
                        <div class="inquiry-item">
                            <div class="inquiry-header">
                                <span class="inquiry-name">${item.name}님</span>
                                <span class="inquiry-date">${date}</span>
                            </div>
                            <div class="inquiry-phone">${item.phone || '전화번호 없음'}</div>
                            <div class="inquiry-content">${item.content}</div>
                        </div>
                    `;
                }).join('');
            } else {
                inquiryListContainer.innerHTML = '<p class="empty-msg">등록된 문의 내역이 없습니다.</p>';
            }
        } catch (error) {
            console.error('Error fetching inquiries:', error);
            inquiryListContainer.innerHTML = '<p class="empty-msg">문의 내역을 불러오는데 실패했습니다.</p>';
        }
    }

    // Initial fetch
    fetchInquiries();

    // 1-2. Fetch and Render Review List
    const reviewListContainer = document.getElementById('review-list');
    const reviewSummary = document.getElementById('review-summary');
    const reviewPagination = document.getElementById('review-pagination');
    const reviewsCache = new Map();
    const REVIEWS_PAGE_SIZE = 5;
    let currentReviewsPage = 1;
    let totalReviewsCount = 0;

    function escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function maskEmail(email) {
        if (!email || typeof email !== 'string') return '';
        const parts = email.split('@');
        if (parts.length !== 2) return email;
        const name = parts[0];
        const domain = parts[1];
        const visible = name.slice(0, 2);
        return `${visible}${'*'.repeat(Math.max(0, name.length - 2))}@${domain}`;
    }

    function starString(rating) {
        const safe = Math.max(0, Math.min(5, Number(rating) || 0));
        return `${'★'.repeat(safe)}${'☆'.repeat(5 - safe)}`;
    }

    function normalizeHttpUrl(value) {
        const raw = String(value ?? '').trim();
        if (!raw) return '';
        try {
            const url = new URL(raw);
            if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
            return url.toString();
        } catch {
            return '';
        }
    }

    function renderReviewItem(item) {
        const date = item.created_at
            ? new Date(item.created_at).toLocaleString('ko-KR', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })
            : '';
        const rating = Number(item.rating) || 0;
        const stars = starString(rating);
        const author = maskEmail(item.author_email);
        const canEdit = !!(currentSession?.user?.email && currentSession.user.email === item.author_email);
        const imageUrl = normalizeHttpUrl(item.image_url);

        return `
            <div class="review-item" data-review-id="${escapeHtml(item.id)}">
                <div class="review-item-header">
                    <div class="review-item-rating" aria-label="별점 ${rating}점">${stars}</div>
                    <div class="review-item-meta">
                        <span class="review-item-email">${escapeHtml(author)}</span>
                        <span class="review-item-date">${escapeHtml(date)}</span>
                    </div>
                </div>
                <div class="review-item-content">${escapeHtml(item.content)}</div>
                ${imageUrl ? `
                    <a class="review-item-image" href="${escapeHtml(imageUrl)}" target="_blank" rel="noopener noreferrer">
                        <img src="${escapeHtml(imageUrl)}" alt="리뷰 이미지">
                    </a>
                ` : ''}
                ${canEdit ? `
                    <div class="review-item-actions">
                        <button type="button" class="btn btn-secondary btn-small review-edit-btn">수정</button>
                        <button type="button" class="btn btn-danger btn-small review-delete-btn">삭제</button>
                    </div>
                ` : ''}
            </div>
        `;
    }

    function renderReviewEditItem(item) {
        const date = item.created_at
            ? new Date(item.created_at).toLocaleString('ko-KR', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            })
            : '';
        const rating = Number(item.rating) || 0;
        const author = maskEmail(item.author_email);
        const imageUrl = normalizeHttpUrl(item.image_url);

        return `
            <div class="review-item" data-review-id="${escapeHtml(item.id)}" data-edit-rating="${escapeHtml(rating)}">
                <div class="review-item-header">
                    <div class="review-item-meta">
                        <span class="review-item-email">${escapeHtml(author)}</span>
                        <span class="review-item-date">${escapeHtml(date)}</span>
                    </div>
                </div>
                <div class="review-edit-stars" aria-label="별점 수정">
                    <button type="button" class="review-edit-star-btn ${rating >= 1 ? 'active' : ''}" data-value="1" aria-label="1점">★</button>
                    <button type="button" class="review-edit-star-btn ${rating >= 2 ? 'active' : ''}" data-value="2" aria-label="2점">★</button>
                    <button type="button" class="review-edit-star-btn ${rating >= 3 ? 'active' : ''}" data-value="3" aria-label="3점">★</button>
                    <button type="button" class="review-edit-star-btn ${rating >= 4 ? 'active' : ''}" data-value="4" aria-label="4점">★</button>
                    <button type="button" class="review-edit-star-btn ${rating >= 5 ? 'active' : ''}" data-value="5" aria-label="5점">★</button>
                </div>
                <div class="form-group" style="margin-top: 15px;">
                    <label for="review-edit-content-${escapeHtml(item.id)}">리뷰 내용</label>
                    <textarea id="review-edit-content-${escapeHtml(item.id)}" class="review-edit-textarea" rows="4" required>${escapeHtml(item.content)}</textarea>
                </div>
                <div class="form-group">
                    <label for="review-edit-image-${escapeHtml(item.id)}">이미지 URL (선택)</label>
                    <input id="review-edit-image-${escapeHtml(item.id)}" class="review-edit-image-input" type="url" inputmode="url" placeholder="https://example.com/image.jpg" value="${escapeHtml(imageUrl)}">
                </div>
                <div class="review-item-actions">
                    <button type="button" class="btn btn-primary btn-small review-save-btn">저장</button>
                    <button type="button" class="btn btn-secondary btn-small review-cancel-btn">취소</button>
                    <button type="button" class="btn btn-danger btn-small review-delete-btn">삭제</button>
                </div>
            </div>
        `;
    }

    function renderReviewPagination() {
        if (!reviewPagination) return;
        const totalPages = Math.max(1, Math.ceil(totalReviewsCount / REVIEWS_PAGE_SIZE));

        reviewPagination.innerHTML = `
            <button type="button" class="review-page-btn" data-action="prev" ${currentReviewsPage <= 1 ? 'disabled' : ''}>이전</button>
            <span class="review-page-indicator">${currentReviewsPage} / ${totalPages}</span>
            <button type="button" class="review-page-btn" data-action="next" ${currentReviewsPage >= totalPages ? 'disabled' : ''}>다음</button>
        `;
    }

    if (reviewPagination) {
        reviewPagination.addEventListener('click', (e) => {
            const btn = e.target instanceof Element ? e.target.closest('button.review-page-btn') : null;
            if (!btn || btn.disabled) return;
            const action = btn.dataset.action;
            const totalPages = Math.max(1, Math.ceil(totalReviewsCount / REVIEWS_PAGE_SIZE));
            if (action === 'prev') currentReviewsPage = Math.max(1, currentReviewsPage - 1);
            if (action === 'next') currentReviewsPage = Math.min(totalPages, currentReviewsPage + 1);
            fetchReviews(currentReviewsPage);
        });
    }

    async function fetchReviews(page = 1) {
        if (!reviewListContainer) return;
        currentReviewsPage = Math.max(1, Number(page) || 1);
        const from = (currentReviewsPage - 1) * REVIEWS_PAGE_SIZE;
        const to = from + REVIEWS_PAGE_SIZE - 1;

        try {
            const { data, error, count } = await _supabase
                .from('reviews')
                .select('*', { count: 'exact' })
                .order('created_at', { ascending: false })
                .range(from, to);

            if (error) throw error;

            if (data && data.length > 0) {
                totalReviewsCount = Number(count ?? 0);
                reviewsCache.clear();
                data.forEach(item => reviewsCache.set(String(item.id), item));
                reviewListContainer.innerHTML = data.map(renderReviewItem).join('');
            } else {
                totalReviewsCount = Number(count ?? 0);
                reviewListContainer.innerHTML = '<p class="empty-msg">등록된 리뷰가 없습니다.</p>';
            }
            if (reviewPagination) renderReviewPagination();
        } catch (error) {
            console.error('Error fetching reviews:', error);
            totalReviewsCount = 0;
            reviewListContainer.innerHTML = '<p class="empty-msg">리뷰를 불러오는데 실패했습니다.</p>';
            if (reviewPagination) renderReviewPagination();
        }
    }

    async function fetchReviewSummary() {
        if (!reviewSummary) return;
        try {
            const agg = await _supabase
                .from('reviews')
                .select('avg_rating:rating.avg(), review_count:id.count()');

            if (!agg.error && agg.data && agg.data.length > 0) {
                const row = agg.data[0] || {};
                const avg = Number(row.avg_rating) || 0;
                const count = Number(row.review_count) || 0;
                reviewSummary.innerText = count > 0
                    ? `평균 별점 ${avg.toFixed(1)} / 5.0 · ${count}건`
                    : '평균 별점 -';
                return;
            }

            const { data, error, count } = await _supabase
                .from('reviews')
                .select('rating', { count: 'exact' })
                .limit(1000);
            if (error) throw error;

            const sum = (data || []).reduce((acc, item) => acc + (Number(item.rating) || 0), 0);
            const sampleCount = Number(data?.length || 0);
            const avg = sampleCount > 0 ? sum / sampleCount : 0;
            const totalCount = Number(count ?? sampleCount);
            reviewSummary.innerText = totalCount > 0
                ? `평균 별점 ${avg.toFixed(1)} / 5.0 · ${totalCount}건`
                : '평균 별점 -';
        } catch (error) {
            console.error('Error fetching review summary:', error);
            reviewSummary.innerText = '평균 별점 -';
        }
    }

    fetchReviews(1);
    fetchReviewSummary();

    if (reviewListContainer) {
        reviewListContainer.addEventListener('click', async (e) => {
            const target = e.target;
            const button = target instanceof Element ? target.closest('button') : null;
            if (!button) return;

            const itemEl = button.closest('.review-item');
            const reviewId = itemEl?.dataset?.reviewId;
            if (!itemEl || !reviewId) return;

            if (button.classList.contains('review-edit-btn')) {
                const record = reviewsCache.get(String(reviewId));
                const email = currentSession?.user?.email;
                if (!record || !email || record.author_email !== email) return;
                itemEl.outerHTML = renderReviewEditItem(record);
                return;
            }

            if (button.classList.contains('review-cancel-btn')) {
                fetchReviews(currentReviewsPage);
                return;
            }

            if (button.classList.contains('review-edit-star-btn')) {
                const value = Number(button.dataset.value);
                if (!Number.isFinite(value)) return;
                itemEl.dataset.editRating = String(value);
                const stars = itemEl.querySelectorAll('.review-edit-star-btn');
                stars.forEach(starBtn => {
                    const v = Number(starBtn.dataset.value);
                    starBtn.classList.toggle('active', v <= value);
                });
                return;
            }

            if (button.classList.contains('review-save-btn')) {
                const email = currentSession?.user?.email;
                if (!email) {
                    alert('로그인 후 리뷰를 수정할 수 있습니다');
                    fetchReviews(currentReviewsPage);
                    return;
                }

                const rating = Number(itemEl.dataset.editRating);
                if (!(rating >= 1 && rating <= 5)) {
                    alert('별점을 선택해주세요. (1~5)');
                    return;
                }

                const textarea = itemEl.querySelector('textarea.review-edit-textarea');
                const content = (textarea?.value ?? '').trim();
                if (!content) {
                    alert('리뷰 내용을 입력해주세요.');
                    return;
                }

                const imageInput = itemEl.querySelector('input.review-edit-image-input');
                const imageUrl = normalizeHttpUrl(imageInput?.value);

                const originalText = button.innerText;
                button.innerText = '저장 중...';
                button.disabled = true;

                try {
                    const updatePayload = { content, rating };
                    if (imageUrl) {
                        updatePayload.image_url = imageUrl;
                    } else {
                        updatePayload.image_url = null;
                    }

                    const { error } = await _supabase
                        .from('reviews')
                        .update(updatePayload)
                        .eq('id', reviewId)
                        .eq('author_email', email);

                    if (error) throw error;
                    alert('리뷰가 수정되었습니다!');
                    fetchReviews(currentReviewsPage);
                    fetchReviewSummary();
                } catch (error) {
                    console.error('Error updating review:', error);
                    alert('리뷰 수정 중 오류가 발생했습니다. 다시 시도해주세요.');
                } finally {
                    button.innerText = originalText;
                    button.disabled = false;
                }
            }

            if (button.classList.contains('review-delete-btn')) {
                const email = currentSession?.user?.email;
                if (!email) {
                    alert('로그인 후 리뷰를 삭제할 수 있습니다');
                    fetchReviews(currentReviewsPage);
                    return;
                }

                if (!confirm('정말 삭제하시겠습니까?')) return;

                const originalText = button.innerText;
                button.innerText = '삭제 중...';
                button.disabled = true;

                try {
                    const { error } = await _supabase
                        .from('reviews')
                        .delete()
                        .eq('id', reviewId)
                        .eq('author_email', email);

                    if (error) throw error;
                    alert('리뷰가 삭제되었습니다!');
                    fetchReviews(1);
                    fetchReviewSummary();
                } catch (error) {
                    console.error('Error deleting review:', error);
                    alert('리뷰 삭제 중 오류가 발생했습니다. 다시 시도해주세요.');
                } finally {
                    button.innerText = originalText;
                    button.disabled = false;
                }
            }
        });
    }

    // 2. Auth Logic
    const authModal = document.getElementById('auth-modal');
    const btnLogin = document.getElementById('btn-login');
    const btnLogout = document.getElementById('btn-logout');
    const authModalClose = document.querySelector('.auth-modal-close');
    const authTabBtns = document.querySelectorAll('.auth-tab-btn');
    const authTabContents = document.querySelectorAll('.auth-tab-content');
    const userInfo = document.getElementById('user-info');
    const userEmailSpan = document.getElementById('user-email');

    const reviewLoginRequired = document.getElementById('review-login-required');
    const reviewForm = document.getElementById('review-form');
    const reviewContent = document.getElementById('review-content');
    const reviewImageUrlInput = document.getElementById('review-image-url');
    const ratingStars = document.getElementById('rating-stars');
    const submitReviewBtn = document.getElementById('submit-review');
    let currentRating = 0;

    function setRating(value) {
        currentRating = value;
        if (!ratingStars) return;
        const starButtons = ratingStars.querySelectorAll('.rating-star-btn');
        starButtons.forEach(btn => {
            const v = Number(btn.dataset.value);
            btn.classList.toggle('active', v <= currentRating);
            btn.setAttribute('aria-checked', String(v === currentRating));
        });
    }

    function updateReviewAuthUI(session) {
        if (!reviewLoginRequired || !reviewForm) return;
        if (session) {
            reviewLoginRequired.style.display = 'none';
            reviewForm.style.display = 'flex';
        } else {
            reviewLoginRequired.style.display = 'block';
            reviewForm.style.display = 'none';
        }
        fetchReviews(1);
        fetchReviewSummary();
    }

    if (ratingStars) {
        const starButtons = ratingStars.querySelectorAll('.rating-star-btn');
        starButtons.forEach(btn => {
            btn.addEventListener('click', () => {
                const value = Number(btn.dataset.value);
                if (!Number.isFinite(value)) return;
                setRating(value);
            });
        });
        setRating(0);
    }

    // Show Auth Modal
    if (btnLogin) {
        btnLogin.addEventListener('click', () => {
            authModal.style.display = 'block';
            document.body.style.overflow = 'hidden';
        });
    }

    // Close Auth Modal
    if (authModalClose) {
        authModalClose.addEventListener('click', () => {
            authModal.style.display = 'none';
            document.body.style.overflow = 'auto';
        });
    }

    // Tab Switching
    authTabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tabId = btn.getAttribute('data-tab');
            
            authTabBtns.forEach(b => b.classList.remove('active'));
            authTabContents.forEach(c => c.classList.remove('active'));
            
            btn.classList.add('active');
            document.getElementById(tabId).classList.add('active');
        });
    });

    // Handle Auth State Changes
    _supabase.auth.onAuthStateChange((event, session) => {
        currentSession = session;
        if (session) {
            // Logged In
            btnLogin.style.display = 'none';
            userInfo.style.display = 'flex';
            userEmailSpan.innerText = session.user.email;
            authModal.style.display = 'none';
            document.body.style.overflow = 'auto';
        } else {
            // Logged Out
            btnLogin.style.display = 'block';
            userInfo.style.display = 'none';
            userEmailSpan.innerText = '';
        }
        updateReviewAuthUI(session);
    });

    _supabase.auth.getSession().then(({ data }) => {
        currentSession = data?.session ?? null;
        updateReviewAuthUI(currentSession);
    });

    // Signup Submission
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('signup-email').value;
            const password = document.getElementById('signup-password').value;

            try {
                const { error } = await _supabase.auth.signUp({ email, password });
                if (error) throw error;
                alert('회원가입 신청이 완료되었습니다. 이메일을 확인해주세요!');
            } catch (error) {
                alert('회원가입 실패: ' + error.message);
            }
        });
    }

    // Login Submission
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;

            try {
                const { error } = await _supabase.auth.signInWithPassword({ email, password });
                if (error) throw error;
                // Modal closed by onAuthStateChange
            } catch (error) {
                alert('로그인 실패: ' + error.message);
            }
        });
    }

    // Logout
    if (btnLogout) {
        btnLogout.addEventListener('click', async () => {
            const { error } = await _supabase.auth.signOut();
            if (error) alert('로그아웃 실패: ' + error.message);
        });
    }

    if (reviewForm) {
        reviewForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            if (!currentSession) {
                updateReviewAuthUI(null);
                alert('로그인 후 리뷰를 작성할 수 있습니다');
                return;
            }

            const email = currentSession.user?.email;
            const content = (reviewContent?.value ?? '').trim();
            const imageUrl = normalizeHttpUrl(reviewImageUrlInput?.value);

            if (!email) {
                alert('로그인 정보가 올바르지 않습니다. 다시 로그인해주세요.');
                return;
            }

            if (!(currentRating >= 1 && currentRating <= 5)) {
                alert('별점을 선택해주세요. (1~5)');
                return;
            }

            if (!content) {
                alert('리뷰 내용을 입력해주세요.');
                return;
            }

            const originalBtnText = submitReviewBtn ? submitReviewBtn.innerText : '';
            if (submitReviewBtn) {
                submitReviewBtn.innerText = '등록 중...';
                submitReviewBtn.disabled = true;
            }

            try {
                const payload = {
                    content,
                    author_email: email,
                    rating: currentRating
                };
                if (imageUrl) payload.image_url = imageUrl;

                const { error } = await _supabase
                    .from('reviews')
                    .insert([payload]);

                if (error) throw error;

                if (reviewContent) reviewContent.value = '';
                if (reviewImageUrlInput) reviewImageUrlInput.value = '';
                setRating(0);
                alert('리뷰가 등록되었습니다!');
                fetchReviews(1);
                fetchReviewSummary();
            } catch (error) {
                console.error('Error submitting review:', error);
                alert('리뷰 등록 중 오류가 발생했습니다. 다시 시도해주세요.');
            } finally {
                if (submitReviewBtn) {
                    submitReviewBtn.innerText = originalBtnText;
                    submitReviewBtn.disabled = false;
                }
            }
        });
    }

    // 3. Modal Logic (Product Details)
    const modal = document.getElementById('modal');
    const modalBody = document.getElementById('modal-body');
    const modalClose = document.querySelector('.modal-close');
    const productCards = document.querySelectorAll('.product-card');

    const modalData = {
        'modal-l': {
            title: '명품 호두파이 (L/M 사이즈)',
            content: '호두당의 자부심이 담긴 시그니처 메뉴입니다. 캘리포니아산 프리미엄 호두만을 엄선하여 쓴맛을 제거하는 전처리 과정을 거쳤습니다. 설탕 대신 천연 메이플 시럽과 꿀을 사용하여 깊고 풍부한 단맛을 느낄 수 있습니다.'
        },
        'modal-mini': {
            title: '답례품용 미니 호두파이 세트',
            content: '결혼식, 돌잔치 등 소중한 분들께 감사의 마음을 전하기에 최적화된 상품입니다. 부담 없는 크기와 고급스러운 패키지로 받는 분들의 만족도가 매우 높습니다. 단체 주문 시 전용 스티커 제작 서비스를 제공합니다.'
        },
        'modal-gift': {
            title: '프리미엄 보자기 포장 옵션',
            content: '전통적인 미를 현대적으로 재해석한 프리미엄 포장 서비스입니다. 상견례나 명절 선물 등 격식이 필요한 자리에 선물의 가치를 더해드립니다. 계절에 맞는 색상의 보자기와 정성스러운 노리개 장식이 포함됩니다.'
        }
    };

    productCards.forEach(card => {
        card.addEventListener('click', () => {
            const modalId = card.getAttribute('data-modal');
            const data = modalData[modalId];
            
            if (data) {
                modalBody.innerHTML = `
                    <h2 style="margin-bottom: 20px; color: #5d4037;">${data.title}</h2>
                    <p style="line-height: 1.8; color: #666;">${data.content}</p>
                    <button class="btn btn-primary" style="margin-top: 30px; width: 100%;">주문 문의하기</button>
                `;
                modal.style.display = 'block';
                document.body.style.overflow = 'hidden'; // Prevent scroll
            }
        });
    });

    modalClose.addEventListener('click', () => {
        modal.style.display = 'none';
        document.body.style.overflow = 'auto';
    });

    window.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
            document.body.style.overflow = 'auto';
        }
    });

    // 3. CTA Button Tracking (Placeholder for GA4)
    const ctaButtons = document.querySelectorAll('.btn');
    ctaButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            const btnText = btn.innerText;
            console.log(`GA4 Event: CTA_Click - ${btnText}`);
            // Example for real GA4:
            // gtag('event', 'cta_click', { 'button_name': btnText });
        });
    });

    // 4. Inquiry Form Submission to Supabase
    const inquiryForm = document.getElementById('inquiry-form');
    if (inquiryForm) {
        inquiryForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const submitBtn = document.getElementById('submit-inquiry');
            const originalBtnText = submitBtn.innerText;
            
            // Get form data
            const formData = new FormData(inquiryForm);
            const inquiryData = {
                name: formData.get('name'),
                phone: formData.get('phone'),
                content: formData.get('content'),
                created_at: new Date().toISOString()
            };

            try {
                // Change button state
                submitBtn.innerText = '전송 중...';
                submitBtn.disabled = true;

                // Insert data into Supabase 'contact' table
                const { data, error } = await _supabase
                    .from('contact')
                    .insert([inquiryData]);

                if (error) throw error;

                // Success
                alert('문의가 접수되었습니다!');
                inquiryForm.reset();
                // Refresh list after submission
                fetchInquiries();
            } catch (error) {
                console.error('Error submitting inquiry:', error);
                alert('문의 접수 중 오류가 발생했습니다. 다시 시도해주세요.');
            } finally {
                // Restore button state
                submitBtn.innerText = originalBtnText;
                submitBtn.disabled = false;
            }
        });
    }
});
