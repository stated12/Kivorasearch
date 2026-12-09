from kivorabot.urlnorm import normalize, host_allowed, crawlable_path
from kivorabot.robots import Robots
from kivorabot.extract import extract
from kivorabot.lang import detect


def test_normalize_strips_tracking_fragment_and_sorts():
    assert normalize("HTTP://Example.ORG:80/a//b?utm_source=x&b=2&a=1&fbclid=z#top") == "http://example.org/a/b?a=1&b=2"
    assert normalize("/p?ref=1", base="https://x.org/dir/") == "https://x.org/p"
    assert normalize("https://x.org") == "https://x.org/"
    assert normalize("mailto:a@b.c") is None and normalize("javascript:alert(1)") is None
    assert normalize("https://user:pw@x.org/") is None
    assert normalize("https://x.org/a;jsessionid=ABC123") == "https://x.org/a"


def test_allowlist_and_extensions():
    assert host_allowed("www.a.org", "a.org") and host_allowed("a.org", "a.org")
    assert not host_allowed("evila.org", "a.org") and not host_allowed("a.org.evil.com", "a.org")
    assert not crawlable_path("https://a.org/x.PDF") and crawlable_path("https://a.org/x.html")


ROBOTS = """User-agent: *
Disallow: /private/
Disallow: /*?print=
Disallow: /tmp$
Allow: /private/open/
Crawl-delay: 4
User-agent: KivoraBot
Disallow: /kivora-only/
"""


def test_robots_specific_group_wins_over_star():
    r = Robots(ROBOTS)
    assert not r.allowed("https://a.org/kivora-only/x")
    assert r.allowed("https://a.org/private/x")      # KivoraBot group replaces the * group
    assert r.crawl_delay() is None


def test_robots_star_rules_wildcards_longest_match_and_delay():
    r = Robots(ROBOTS.split("User-agent: KivoraBot")[0])
    assert not r.allowed("https://a.org/private/x") and r.allowed("https://a.org/private/open/y")
    assert not r.allowed("https://a.org/p?print=1") and r.allowed("https://a.org/p?x=1")
    assert not r.allowed("https://a.org/tmp") and r.allowed("https://a.org/tmp2")
    assert r.crawl_delay() == 4
    assert Robots.disallow_all().allowed("https://a.org/") is False and Robots.allow_all().allowed("https://a.org/x")
    assert Robots("User-agent: *\nDisallow:\n").allowed("https://a.org/x")


def test_extract_text_meta_noindex_and_canonical():
    html = ('<html lang="hi"><head><title> T  1 </title><meta name="description" content="D"><meta name="robots" content="NoIndex, follow">'
            '<link rel="canonical" href="/c"><meta property="article:published_time" content="2024-03-05T10:00:00Z"></head>'
            '<body><nav>NAV</nav><h1>Head</h1><p>Hello <b>world</b></p><script>bad()</script><a href="/x" rel="nofollow">n</a><a href="/y">y</a></body></html>')
    e = extract(html, {})
    assert e["title"] == "T 1" and e["description"] == "D" and e["noindex"] and not e["nofollow"]
    assert e["canonical"] == "/c" and e["published"].year == 2024
    assert "NAV" not in e["body"] and "bad()" not in e["body"] and "Hello world" in e["body"]
    assert e["headings"] == "Head" and e["lang_attr"] == "hi"
    assert extract("<html><body>x</body></html>", {"X-Robots-Tag": "noindex"})["noindex"]
    assert extract("<html><body>x</body></html>", {"X-Robots-Tag": "googlebot: noindex"})["noindex"] is False
    assert extract("<html><body>x</body></html>", {"X-Robots-Tag": "kivorabot: noindex, nofollow"})["nofollow"]
    assert extract('<meta name="robots" content="nofollow"><a href="/z">z</a>', {})["links"] == []


def test_language_detection():
    assert detect("The quick brown fox is in the garden and it is for the people that are here with us") == "en"
    assert detect("यह भारत सरकार की योजना है और यह सभी नागरिकों के लिए है जो गाँव में रहते हैं") == "hi"
    assert detect("हे महाराष्ट्र सरकारचे धोरण आहे आणि ते सर्व नागरिकांसाठी आहे कारण ते गावात राहतात") == "mr"
    assert detect("இது இந்திய அரசின் திட்டம் மற்றும் அனைத்து குடிமக்களுக்கும் உரியது") == "ta"
    assert detect("ఇది భారత ప్రభుత్వ పథకం మరియు పౌరులందరికీ వర్తిస్తుంది ఇక్కడ") == "te"
    assert detect("આ ભારત સરકારની યોજના છે અને તે બધા નાગરિકો માટે છે અહીં") == "gu"
    assert detect("یہ حکومت کی اسکیم ہے اور یہ تمام شہریوں کے لیے ہے جو گاؤں میں رہتے ہیں") == "ur"
    assert detect("zzzz") is None and detect("short", "hi-IN") == "hi"
