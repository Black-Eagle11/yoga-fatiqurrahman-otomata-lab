import 'package:dartz/dartz.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:ditonton/domain/usecases/get_tv_season_detail.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/mockito.dart';

import '../../helpers/test_helper.mocks.dart';

void main() {
  late GetTvSeasonDetail usecase;
  late MockTvRepository mockTvRepository;

  setUp(() {
    mockTvRepository = MockTvRepository();
    usecase = GetTvSeasonDetail(mockTvRepository);
  });

  const tTvId = 1;
  const tSeasonNumber = 1;

  const tSeasonDetail = SeasonDetail(
    id: 101,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodes: [],
  );

  test('should get season detail from the repository', () async {
    // arrange
    when(
      mockTvRepository.getSeasonDetail(
        tvId: tTvId,
        seasonNumber: tSeasonNumber,
      ),
    ).thenAnswer((_) async => const Right(tSeasonDetail));

    // act
    final result = await usecase.execute(
      tvId: tTvId,
      seasonNumber: tSeasonNumber,
    );

    // assert
    expect(result, const Right(tSeasonDetail));
    verify(
      mockTvRepository.getSeasonDetail(
        tvId: tTvId,
        seasonNumber: tSeasonNumber,
      ),
    ).called(1);
    verifyNoMoreInteractions(mockTvRepository);
  });
}
