cmake_minimum_required(VERSION 3.24)
project(MuServerUnitTests LANGUAGES CXX)

# Standalone C++17 test project for pure server helpers. It intentionally does
# not include the production server CMake targets (MySQL/socket dependencies).
set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

include(FetchContent)
FetchContent_Declare(
  googletest
  URL https://github.com/google/googletest/releases/download/v1.18.0/googletest-1.18.0.tar.gz
  URL_HASH SHA256=6e3191c1455468b3fc35a417fb565c1c5071aee1b7e7f85e30cf48a98d37d8b5
)
set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
FetchContent_MakeAvailable(googletest)

enable_testing()

add_executable(mu-server-unit-tests totp_test.cpp)
target_include_directories(mu-server-unit-tests PRIVATE
  "${CMAKE_CURRENT_SOURCE_DIR}/../../Source/MuServer/Common"
)
target_link_libraries(mu-server-unit-tests PRIVATE GTest::gtest_main)

include(GoogleTest)
gtest_discover_tests(mu-server-unit-tests)
