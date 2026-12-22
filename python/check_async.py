"""Run outside pytest's synchronous Playwright session."""
import asyncio
import sys

from playwright.async_api import async_playwright
from typeworld_ime import IMEError, assert_ime_async, replay_ime_async


async def check(engine):
    async with async_playwright() as pw:
        browser = await getattr(pw, engine).launch()
        try:
            page = await browser.new_page()
            await page.set_content("<textarea></textarea><ol><li>earlier</li></ol>")
            field = page.locator("textarea")
            messages = page.locator("li").all_text_contents
            await field.evaluate("""box => {
                box.onkeydown = e => {
                    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
                    e.preventDefault();
                    const item = document.createElement('li');
                    item.textContent = box.value;
                    document.querySelector('ol').append(item);
                    box.value = '';
                };
            }""")
            case = dict(id="vi-enter", updates=["ho", "họp"], expected="họp",
                        confirm="during", confirmKeyCode=13)
            await assert_ime_async(field, case, messages, settle=lambda: asyncio.sleep(0))
            assert await messages() == ["earlier", "họp"]
            trace = await replay_ime_async(field, "fr-accent")
            assert trace["actual"] == "e\u0301"
            await field.fill("")
            await field.evaluate("box => { box.onkeydown = e => e.preventDefault(); }")
            try:
                await assert_ime_async(field, "ja-webkit", messages)
            except IMEError as failure:
                assert "exactly once" in str(failure)
            else:
                raise AssertionError("A blocked plain Enter escaped detection")
            print(engine, "async replay, composition, send and blocked Enter passed")
        finally:
            await browser.close()


if __name__ == "__main__":
    asyncio.run(check(sys.argv[1]))
