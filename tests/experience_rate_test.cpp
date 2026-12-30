#include "ExperienceTableMath.h"

#include <gtest/gtest.h>

namespace {

EXPERIENCE_TABLE_INFO Row(int minLevel, int maxLevel, int minReset, int maxReset,
                          int minGrandReset, int maxGrandReset, int rate)
{
    return EXPERIENCE_TABLE_INFO{minLevel, maxLevel, minReset, maxReset,
                                 minGrandReset, maxGrandReset, rate};
}

} // namespace

TEST(ExperienceRateMath, EmptyTableFallsBackToHundred)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table;
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 1, 0, 0), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 400, 20, 5), 100);
}

TEST(ExperienceRateMath, LevelBoundsAreInclusive)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table = {
        Row(1, 10, -1, -1, -1, -1, 200),
    };

    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 0, 0, 0), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 1, 0, 0), 200);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 5, 20, 3), 200);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 0, 0), 200);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 11, 0, 0), 100);
}

TEST(ExperienceRateMath, AllWildcardsMatchAnyCharacter)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table = {
        Row(-1, -1, -1, -1, -1, -1, 150),
    };

    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 1, 0, 0), 150);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 999, 50, 9), 150);
}

TEST(ExperienceRateMath, ResetBoundsAreInclusive)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table = {
        Row(1, 400, 0, 2, -1, -1, 250),
    };

    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 0, 0), 250);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 2, 0), 250);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 3, 0), 100);
}

TEST(ExperienceRateMath, GrandResetBoundsAreInclusive)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table = {
        Row(-1, -1, -1, -1, 1, 3, 300),
    };

    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 0, 0), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 0, 1), 300);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 0, 3), 300);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 0, 4), 100);
}

TEST(ExperienceRateMath, AllBoundsMustMatchTogether)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table = {
        Row(10, 20, 1, 2, 0, 0, 175),
    };

    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 15, 1, 0), 175);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 20, 2, 0), 175);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 9, 1, 0), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 21, 1, 0), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 15, 0, 0), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 15, 3, 0), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 15, 1, 1), 100);
}

TEST(ExperienceRateMath, FirstMatchingRowWins)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table = {
        Row(1, 10, -1, -1, -1, -1, 120),
        Row(5, 15, -1, -1, -1, -1, 200),
    };

    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 7, 0, 0), 120);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 12, 0, 0), 200);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 20, 0, 0), 100);
}

TEST(ExperienceRateMath, UnlimitedRowsSucceedEachOther)
{
    const std::vector<EXPERIENCE_TABLE_INFO> table = {
        Row(1, 400, 0, 0, 0, 0, 75),
        Row(1, 400, 1, -1, 0, 0, 110),
        Row(1, 400, 1, -1, 1, 1, 140),
        Row(401, -1, -1, -1, -1, -1, 160),
    };

    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 0, 0), 75);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 1, 0), 110);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 2, 1), 140);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 10, 2, 2), 100);
    EXPECT_EQ(ExperienceTableMath::GetExperienceRate(table, 401, 0, 0), 160);
}
