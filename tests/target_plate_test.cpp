#include "ui/TargetPlate.h"

#include <gtest/gtest.h>
#include <cstring>
#include <string>

namespace {

std::string Format(const char* name, unsigned int level)
{
    char buffer[64];
    TargetPlate::FormatName(buffer, sizeof(buffer), name, level);
    return buffer;
}

} // namespace

TEST(TargetPlate, FormatsNameAndLevelWithUtf8MiddleDot)
{
    const std::string text = Format("Fallen Knight", 42);
    EXPECT_EQ("Fallen Knight \xC2\xB7 Lv 42", text);
    // The separator is U+00B7 encoded as the two-byte UTF-8 sequence C2 B7.
    EXPECT_NE(std::string::npos, text.find("\xC2\xB7"));
}

TEST(TargetPlate, HandlesMaximumCatalogLevel)
{
    EXPECT_EQ("Golden Budge Dragon \xC2\xB7 Lv 65535", Format("Golden Budge Dragon", 65535));
}

TEST(TargetPlate, OmitsLevelSuffixWhenLevelIsZero)
{
    EXPECT_EQ("Fallen Knight", Format("Fallen Knight", 0));
    EXPECT_EQ("Budge Dragon", Format("Budge Dragon", 0));
}

TEST(TargetPlate, EmptyOrMissingNameProducesEmptyOutput)
{
    char buffer[16] = "junk";
    EXPECT_EQ(0u, TargetPlate::FormatName(buffer, sizeof(buffer), nullptr, 10));
    EXPECT_STREQ("", buffer);
    EXPECT_EQ(0u, TargetPlate::FormatName(buffer, sizeof(buffer), "", 10));
    EXPECT_STREQ("", buffer);
    EXPECT_EQ(0u, TargetPlate::FormatName(nullptr, 0, "Mob", 1));
}

TEST(TargetPlate, TruncationKeepsNulTerminator)
{
    char buffer[8];
    const std::size_t written = TargetPlate::FormatName(buffer, sizeof(buffer), "Fallen Knight", 42);
    EXPECT_EQ(std::strlen(buffer), written);
    EXPECT_EQ(7u, written);
    EXPECT_EQ('\0', buffer[sizeof(buffer) - 1]);
}

TEST(TargetPlate, ShowsForHoveredOrSelectedMonster)
{
    EXPECT_TRUE(TargetPlate::ShouldShow(true, 2, false, false));
    EXPECT_TRUE(TargetPlate::ShouldShow(true, 2, false, true));
}

TEST(TargetPlate, ShowsForHelperTargetEvenWhileAttacking)
{
    EXPECT_TRUE(TargetPlate::ShouldShow(true, 2, true, true));
}

TEST(TargetPlate, HiddenWhileAttackingWithoutHelperTarget)
{
    EXPECT_FALSE(TargetPlate::ShouldShow(true, 2, true, false));
}

TEST(TargetPlate, HiddenForMissingOrNonMonsterEntities)
{
    EXPECT_FALSE(TargetPlate::ShouldShow(false, 2, false, false));
    EXPECT_FALSE(TargetPlate::ShouldShow(true, 1, false, false));
    EXPECT_FALSE(TargetPlate::ShouldShow(true, 4, false, true));
}

TEST(TargetPlate, ResolveNameFallsBackToCatalogName)
{
    EXPECT_STREQ("Entity Name", TargetPlate::ResolveName("Entity Name", "Catalog Name"));
    EXPECT_STREQ("Catalog Name", TargetPlate::ResolveName("", "Catalog Name"));
    EXPECT_STREQ("Catalog Name", TargetPlate::ResolveName(nullptr, "Catalog Name"));
    EXPECT_STREQ("", TargetPlate::ResolveName("", ""));
    EXPECT_STREQ("", TargetPlate::ResolveName(nullptr, nullptr));
}

TEST(TargetPlate, FormatFittedKeepsShortLabel)
{
    auto measure = [](const char* value) { return (int)std::strlen(value); };
    char buffer[64];
    const std::size_t written = TargetPlate::FormatFitted(
        buffer, sizeof(buffer), "Fallen Knight", 42, 64, measure);
    EXPECT_EQ(std::strlen(buffer), written);
    EXPECT_STREQ("Fallen Knight \xC2\xB7 Lv 42", buffer);
}

TEST(TargetPlate, TruncatesLongNameAndPreservesLevelSuffix)
{
    auto measure = [](const char* value) { return (int)std::strlen(value); };
    char buffer[64];
    const std::size_t written = TargetPlate::FormatFitted(
        buffer, sizeof(buffer), "Ancient Golden Budge Dragon", 42, 20, measure);
    EXPECT_EQ(std::strlen(buffer), written);
    EXPECT_LE(measure(buffer), 20);
    EXPECT_STREQ("Ancient ... \xC2\xB7 Lv 42", buffer);
}

TEST(TargetPlate, TruncatesLongNameWithoutLevelSuffix)
{
    auto measure = [](const char* value) { return (int)std::strlen(value); };
    char buffer[64];
    const std::size_t written = TargetPlate::FormatFitted(
        buffer, sizeof(buffer), "Fallen Knight", 0, 12, measure);
    EXPECT_EQ(std::strlen(buffer), written);
    EXPECT_LE(measure(buffer), 12);
    EXPECT_STREQ("Fallen Kn...", buffer);
    EXPECT_EQ(std::string::npos, std::string(buffer).find("Lv "));
}

TEST(TargetPlate, TruncationDoesNotSplitUtf8CodePoint)
{
    auto measure = [](const char* value) { return (int)std::strlen(value); };
    char buffer[64];
    TargetPlate::FormatFitted(
        buffer, sizeof(buffer), "AB\xC3\xB3" "CDEFGH", 0, 6, measure);
    EXPECT_LE(measure(buffer), 6);
    // The 2-byte o-acute cannot be cut in half; it is dropped with its prefix.
    EXPECT_STREQ("AB...", buffer);
}
