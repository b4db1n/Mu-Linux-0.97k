#include "stdafx.h"
#include "render/Gfx.h"
#include "platform/Text.h"
#include "ui/HealthBar.h"
#include "ui/TargetPlate.h"
#include "app/config/UserSettings.h"
#include "assets/data/ContentCatalog.h"
#include "game/entity/EntityView.h"

extern "C" SIZE* __cdecl RenderCenteredText(int x, int y, const char* text);

CHealthBar gHealthBar;

void CHealthBar::Clear()
{
    m_Count = 0;
}

void CHealthBar::Remove(WORD index)
{
    for (int i = 0; i < m_Count; ++i)
        if (m_Entries[i].index == index) m_Entries[i].index = 0xFFFF;
}

bool CHealthBar::Receive(const BYTE* packet, int size)
{
    // Protocol.h del server: PMSG_HEALTH_BAR_SEND + count PMSG_HEALTH_BAR.
    if (!packet || size < (int)sizeof(Proto::PMSG_HEALTH_BAR_SEND)) return false;
    Proto::PMSG_HEALTH_BAR_SEND header;
    memcpy(&header, packet, sizeof(header));
    if (header.count > (size - sizeof(header)) / sizeof(Proto::PMSG_HEALTH_BAR)) return false;
    // Validar primero: no reservar una copia del viewport en el stack.
    Proto::PMSG_HEALTH_BAR entry;
    for (int i = 0; i < header.count; ++i) {
        memcpy(&entry, packet + sizeof(header) + i * sizeof(entry), sizeof(entry));
        if (entry.rateHP > 100) return false;
    }
    // Fase 5 (C2): el server ya no manda la foto completa cada segundo, sólo
    // las filas que cambiaron; se mezclan con las que ya hay.
    for (int i = 0; i < header.count; ++i) {
        memcpy(&entry, packet + sizeof(header) + i * sizeof(entry), sizeof(entry));
        Set(entry.index, entry.type, entry.rateHP);
    }
    return true;
}

void CHealthBar::Set(WORD index, BYTE type, BYTE rateHP)
{
    if (index == 0xFFFF || rateHP > 100) return;
    int freeSlot = -1;
    for (int i = 0; i < m_Count; ++i) {
        if (m_Entries[i].index == index) {
            m_Entries[i].type = type;
            m_Entries[i].rateHP = rateHP;
            return;
        }
        if (freeSlot < 0 && m_Entries[i].index == 0xFFFF) freeSlot = i;
    }
    if (freeSlot < 0) {
        if (m_Count >= (int)(sizeof(m_Entries) / sizeof(m_Entries[0]))) return;
        freeSlot = m_Count++;
    }
    m_Entries[freeSlot].index = index;
    m_Entries[freeSlot].type = type;
    m_Entries[freeSlot].rateHP = rateHP;
}

const Proto::PMSG_HEALTH_BAR* CHealthBar::Find(WORD index, BYTE type) const
{
    if (index == 0xFFFF) return nullptr;
    for (int i = 0; i < m_Count; ++i)
        if (m_Entries[i].index == index && m_Entries[i].type == type) return &m_Entries[i];
    return nullptr;
}

const Proto::PMSG_HEALTH_BAR* CHealthBar::FindEntity(const BYTE* entity) const
{
    const EntityView view(entity);
    if (!view.IsActive() || view.Kind() != EntityView::MonsterKind || view.MonsterIndex() == EntityView::SoccerBall)
        return nullptr;
    // Muerto (ReceiveDie / 0x9C marcan Dead) o en 0 %: la barra se va enseguida,
    // sin esperar a que termine la animación de muerte y se borre la entidad.
    if (AsCharacter(entity)->Dead) return nullptr;
    const Proto::PMSG_HEALTH_BAR* bar = Find(view.NetworkKey(), view.Kind());
    return (bar && bar->rateHP == 0) ? nullptr : bar;
}

namespace {
struct HealthBarLayout {
    static constexpr int Width = 70, Height = 6, LabelOffset = 8;
    static constexpr float WorldOffset = 100.0f;
    // Dark-metal target nameplate: 640x480 logical coordinates, top-center.
    static constexpr int TargetX = 210, TargetY = 4, TargetWidth = 220, TargetHeight = 22;
    static constexpr int TargetInnerPadding = 12;
    static constexpr int TargetTextMaxWidth = TargetWidth - 2 * TargetInnerPadding;
    static constexpr int TargetHpX = TargetX + 2, TargetHpY = TargetY + TargetHeight;
    static constexpr int TargetHpWidth = TargetWidth - 4, TargetHpHeight = 7;
};

void DrawBar(int x, int y, float width, float height, BYTE percent, bool selected)
{
    EnableAlphaTest(true);
    Gfx::Color4f(0.0f, 0.0f, 0.0f, selected ? 1.0f : 0.5f);
    GL_DrawRect((float)x, (float)y, width, height);
    Gfx::Color4f(selected ? 0.5f : 0.8f, 0.0f, 0.0f, 1.0f);
    const float pad = height >= 6.0f ? 2.0f : 1.0f;
    GL_DrawRect((float)x + pad, (float)y + pad, (width - 2 * pad) * percent / 100.0f, height - 2 * pad);
    Gfx::Color4f(1.0f, 1.0f, 1.0f, 1.0f);
    GL_ResetState();
}

void DrawLabel(const BYTE* entity, BYTE percent, int center, int y, DWORD background)
{
    char text[64];
    Platform::TextFormatSecure(text, "%.31s: %u%%", EntityView(entity).Name(), (unsigned int)percent);
    const DWORD savedBack = m_dwBackColor;
    const DWORD savedText = m_dwTextColor;
    HGDIOBJ oldFont = gFont.SelectFont(gFont.GetTextDC(), gFont.GetFont(FONT_NORMAL));
    EnableAlphaTest(true);
    Gfx::Color4f(1, 1, 1, 1);
    m_dwBackColor = background;
    m_dwTextColor = 0xFFFFFFFFu;
    RenderCenteredText(center, y, text);
    m_dwBackColor = savedBack;
    m_dwTextColor = savedText;
    gFont.SelectFont(gFont.GetTextDC(), oldFont);
    GL_ResetState();
}

void FillRect(float x, float y, float width, float height, float r, float g, float b, float a)
{
    if (width <= 0.0f || height <= 0.0f) return;
    Gfx::Color4f(r, g, b, a);
    GL_DrawRect(x, y, width, height);
}

// Dark-metal top-center plate: near-black steel border, beveled bars, side rails
// and rivets. Drawn with the shared Gfx/BufferedDraw 2D rectangle path only.
void DrawDarkMetalPlate()
{
    constexpr float X = (float)HealthBarLayout::TargetX;
    constexpr float Y = (float)HealthBarLayout::TargetY;
    constexpr float W = (float)HealthBarLayout::TargetWidth;
    constexpr float H = (float)HealthBarLayout::TargetHeight;
    FillRect(X, Y, W, H, 0.025f, 0.03f, 0.038f, 0.95f);                 // outer steel-black border
    FillRect(X + 1, Y + 1, W - 2, 1, 0.36f, 0.4f, 0.45f, 0.95f);       // top highlight bevel
    FillRect(X + 1, Y + 2, W - 2, 6, 0.18f, 0.2f, 0.23f, 0.95f);       // upper brushed band
    FillRect(X + 1, Y + 8, W - 2, 1, 0.06f, 0.068f, 0.08f, 0.9f);      // dark seam
    FillRect(X + 1, Y + 9, W - 2, 7, 0.115f, 0.13f, 0.15f, 0.95f);     // center band behind text
    FillRect(X + 1, Y + 16, W - 2, 4, 0.065f, 0.075f, 0.09f, 0.95f);   // lower shaded band
    FillRect(X + 1, Y + H - 2, W - 2, 1, 0.02f, 0.022f, 0.028f, 0.95f); // bottom shadow
    FillRect(X + 2, Y + 2, 2, H - 4, 0.27f, 0.3f, 0.34f, 0.9f);        // left rail
    FillRect(X + W - 4, Y + 2, 2, H - 4, 0.27f, 0.3f, 0.34f, 0.9f);    // right rail
    FillRect(X + 5, Y + 4, 2, 2, 0.45f, 0.48f, 0.52f, 0.9f);           // upper rivets
    FillRect(X + W - 7, Y + 4, 2, 2, 0.45f, 0.48f, 0.52f, 0.9f);
    FillRect(X + 5, Y + H - 6, 2, 2, 0.18f, 0.2f, 0.23f, 0.9f);        // lower rivets
    FillRect(X + W - 7, Y + H - 6, 2, 2, 0.18f, 0.2f, 0.23f, 0.9f);
    FillRect(X + 1, Y + H - 3, W - 2, 1, 0.32f, 0.045f, 0.06f, 0.9f);  // dark crimson keyline
}

// Dark-red track with a crimson fill; drawn only when HP data is available.
void DrawTargetHpBar(BYTE percent)
{
    constexpr float X = (float)HealthBarLayout::TargetHpX;
    constexpr float Y = (float)HealthBarLayout::TargetHpY;
    constexpr float W = (float)HealthBarLayout::TargetHpWidth;
    constexpr float H = (float)HealthBarLayout::TargetHpHeight;
    FillRect(X, Y, W, H, 0.02f, 0.022f, 0.028f, 0.96f);                 // frame
    FillRect(X + 1, Y + 1, W - 2, H - 2, 0.19f, 0.035f, 0.045f, 0.96f); // dark-red track
    const float fillWidth = (W - 2) * (float)percent / 100.0f;
    if (fillWidth > 0.0f) {
        FillRect(X + 1, Y + 1, fillWidth, H - 2, 0.8f, 0.075f, 0.11f, 0.98f);  // crimson fill
        FillRect(X + 1, Y + 1, fillWidth, 1, 0.96f, 0.27f, 0.3f, 0.9f);        // top highlight
        FillRect(X + 1, Y + H - 2, fillWidth, 1, 0.55f, 0.035f, 0.06f, 0.9f);  // bottom shade
    }
}

void DrawTargetText(const char* name, unsigned level)
{
    if (!name || !*name) return;
    HDC dc = gFont.GetTextDC();
    if (!dc) return;
    const HGDIOBJ oldFont = gFont.SelectFont(dc, gFont.GetFont(FONT_BOLD));
    const float rateX = gWindow.GetScreenRateX() > 0.0f ? gWindow.GetScreenRateX() : 1.0f;
    const float rateY = gWindow.GetScreenRateY() > 0.0f ? gWindow.GetScreenRateY() : 1.0f;
    auto measure = [dc, rateX](const char* value) -> int {
        SIZE sz = {};
        if (!gFont.MeasureText(dc, value, Platform::TextLength(value), &sz)) return 0;
        return (int)((float)sz.cx / rateX + 0.999f);
    };
    char text[128];
    if (TargetPlate::FormatFitted(text, sizeof(text), name, level,
            HealthBarLayout::TargetTextMaxWidth, measure) == 0) {
        gFont.SelectFont(dc, oldFont);
        return;
    }
    const int lineHeight = (int)((float)gFont.GetHeight() / rateY + 0.999f);
    const int line = lineHeight > 0 ? lineHeight : 1;
    const int textY = HealthBarLayout::TargetY + (HealthBarLayout::TargetHeight - line) / 2;
    // RenderText forwards p2 to UI_RenderText, which maps any nonzero value to
    // UI_DrawText iSort=2 (center) and 0 to iSort=1 (left). Compute the centered
    // x explicitly from the measured width so both shadow and foreground passes
    // are centered inside the plate without relying on that indirection.
    SIZE textSize = {};
    gFont.MeasureText(dc, text, Platform::TextLength(text), &textSize);
    const int textWidth = (int)((float)textSize.cx / rateX);
    const int textX = HealthBarLayout::TargetX +
        (HealthBarLayout::TargetWidth - textWidth) / 2;

    const DWORD savedText = m_dwTextColor;
    const DWORD savedBack = m_dwBackColor;
    m_dwBackColor = 0;
    Gfx::Color4f(1.0f, 1.0f, 1.0f, 1.0f);
    m_dwTextColor = 0xD0000000u;  // shadow (ABGR)
    RenderText(textX + 1, textY + 1, text, 0, 0, nullptr);
    m_dwTextColor = 0xFFF2EDE8u;  // light silver text (ABGR)
    RenderText(textX, textY, text, 0, 0, nullptr);
    m_dwTextColor = savedText;
    m_dwBackColor = savedBack;
    gFont.SelectFont(dc, oldFont);
    Gfx::Color4f(1.0f, 1.0f, 1.0f, 1.0f);
}

} // namespace

// DESVIACION DLL HealthBar.cpp: HealthBarType=3, como Encoder/MainInfo.ini.
// IDA: Render_GameFrame (0x004BBFB0), después de RenderPartyHP (0x004BCA20).
void CHealthBar::DrawViewport() const
{
    if (SceneFlag != 5 || gUserSettings.GetDeleteHealthBar() || !CharactersClient) return;
    const BYTE* base = (const BYTE*)(uintptr_t)CharactersClient;
    for (int i = 0; i < EntityView::Capacity; ++i) {
        const BYTE* entity = base + i * EntityView::Stride;
        const auto* bar = FindEntity(entity);
        if (!bar) continue;
        const EntityView view(entity);
        float position[3] = { view.X(), view.Y(), view.Z() + view.Height() + HealthBarLayout::WorldOffset };
        int x, y;
        Camera_ProjectWorldToScreen(position, &x, &y);
        // DESVIACION: el tamaño sigue a la distancia de la cámara (el DLL lo
        // dejaba fijo y con la cámara 3D alejada las barras quedaban enormes).
        // 100 unidades verticales miden ~31 px con la cámara normal.
        float above[3] = { position[0], position[1], position[2] + 100.0f };
        int ax, ay;
        Camera_ProjectWorldToScreen(above, &ax, &ay);
        const float span = sqrtf(float((ax - x) * (ax - x) + (ay - y) * (ay - y)));
        float scale = span / 31.0f;
        scale = scale < 0.4f ? 0.4f : scale > 1.0f ? 1.0f : scale;
        const int width = int(HealthBarLayout::Width * scale + 0.5f);
        const int height = int(HealthBarLayout::Height * scale + 0.5f) < 3 ? 3 : int(HealthBarLayout::Height * scale + 0.5f);
        x -= width / 2;
        if (MouseX >= (DWORD)x && MouseX < (DWORD)(x + width) && MouseY >= (DWORD)y && MouseY < (DWORD)(y + height))
            DrawLabel(entity, bar->rateHP, x + width / 2, y - HealthBarLayout::LabelOffset, 0x80000000u);
        DrawBar(x, y, (float)width, (float)height, bar->rateHP, false);
    }
}

// IDA: RenderMonsterName (0x004CB6F0); DLL DrawPointingHealthBar (0x004CB7AD).
// Dark-metal top-center target plate with the monster name/level and an optional
// dark-red HP bar. The plate stays visible when the HP option is off or the
// health data is missing; only the HP strip is omitted in those cases.
bool CHealthBar::DrawTargetPlate(const BYTE* entity) const
{
    if (SceneFlag != 5 || !entity) return false;
    const EntityView view(entity);
    if (!view.IsActive() || view.Kind() != EntityView::MonsterKind) return false;

    const CatalogMonster* monster = gContentCatalog.GetMonster(view.MonsterClass());
    const char* name = TargetPlate::ResolveName(view.Name(), monster ? monster->Name : nullptr);
    if (!*name || !gFont.GetTextDC()) return false;

    const unsigned level = monster ? (unsigned)monster->Level : 0u;

    EnableAlphaTest(true);
    DrawDarkMetalPlate();
    if (!gUserSettings.GetDeleteHealthBar()) {
        if (const Proto::PMSG_HEALTH_BAR* bar = FindEntity(entity))
            DrawTargetHpBar(bar->rateHP);
    }
    DrawTargetText(name, level);

    // Leave neutral Gfx state for the rest of the HUD pass.
    Gfx::Color4f(1.0f, 1.0f, 1.0f, 1.0f);
    GL_ResetState();
    return true;
}

bool CHealthBar::DrawSelected(const BYTE* entity) const
{
    return DrawTargetPlate(entity);
}
