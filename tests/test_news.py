import unittest
import server


class FeedTest(unittest.TestCase):
    def test_filter_and_excerpt(self):
        item = """<item><title>Ташкент</title><link>https://www.gazeta.uz/ru/story/</link>
        <pubDate>Sat, 12 Dec 2026 12:00:00 GMT</pubDate>
        <description><![CDATA[<b>Один</b>&nbsp;два]]></description></item>"""
        xml = '<rss><channel>'+item+item.replace('www.gazeta.uz','example.org')+'</channel></rss>'
        rows = server.parse_feed(xml.encode())
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]['summary'], 'Один два')

    def test_empty(self):
        with self.assertRaises(ValueError):
            server.parse_feed(b'<rss/>')
