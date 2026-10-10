// test/presentation/provider/season_detail_notifier_test.dart
import 'package:dartz/dartz.dart';
import 'package:ditonton/common/failure.dart';
import 'package:ditonton/common/state_enum.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:ditonton/domain/usecases/get_tv_season_detail.dart';
import 'package:ditonton/presentation/provider/season_detail_notifier.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mockito/annotations.dart';
import 'package:mockito/mockito.dart';

import 'season_detail_notifier_test.mocks.dart';

@GenerateMocks([GetTvSeasonDetail])
void main() {
  late SeasonDetailNotifier notifier;
  late MockGetTvSeasonDetail mockGetTvSeasonDetail;
  late int listenerCallCount;

  setUp(() {
    listenerCallCount = 0;
    mockGetTvSeasonDetail = MockGetTvSeasonDetail();

    notifier = SeasonDetailNotifier(getTvSeasonDetail: mockGetTvSeasonDetail)
      ..addListener(() {
        listenerCallCount += 1;
      });
  });

  const tvId = 1;
  const seasonNumber = 1;

  const tSeasonDetail = SeasonDetail(
    id: 101,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodes: <Episode>[],
  );

  group('Season Detail', () {
    test('initial state should be empty', () {
      expect(notifier.state, RequestState.empty);
      expect(notifier.season, null);
      expect(notifier.message, '');
    });

    test('should get data from the usecase', () async {
      // arrange
      when(
        mockGetTvSeasonDetail.execute(tvId: tvId, seasonNumber: seasonNumber),
      ).thenAnswer((_) async => const Right(tSeasonDetail));

      // act
      await notifier.fetchSeasonDetail(tvId: tvId, seasonNumber: seasonNumber);

      // assert
      verify(
        mockGetTvSeasonDetail.execute(tvId: tvId, seasonNumber: seasonNumber),
      );
    });

    test('should change state to loading when usecase is called', () {
      // arrange
      when(
        mockGetTvSeasonDetail.execute(tvId: tvId, seasonNumber: seasonNumber),
      ).thenAnswer((_) async => const Right(tSeasonDetail));

      // act
      notifier.fetchSeasonDetail(tvId: tvId, seasonNumber: seasonNumber);

      // assert
      expect(notifier.state, RequestState.loading);
      expect(listenerCallCount, 1);
    });

    test('should change season detail when data is gotten successfully',
        () async {
      // arrange
      when(
        mockGetTvSeasonDetail.execute(tvId: tvId, seasonNumber: seasonNumber),
      ).thenAnswer((_) async => const Right(tSeasonDetail));

      // act
      await notifier.fetchSeasonDetail(tvId: tvId, seasonNumber: seasonNumber);

      // assert
      expect(notifier.state, RequestState.loaded);
      expect(notifier.season, tSeasonDetail);
      expect(notifier.message, '');
      expect(listenerCallCount, 2);
    });

    test('should return error when data is unsuccessful', () async {
      // arrange
      when(
        mockGetTvSeasonDetail.execute(tvId: tvId, seasonNumber: seasonNumber),
      ).thenAnswer(
        (_) async => const Left(ServerFailure('Server Failure')),
      );

      // act
      await notifier.fetchSeasonDetail(tvId: tvId, seasonNumber: seasonNumber);

      // assert
      expect(notifier.state, RequestState.error);
      expect(notifier.season, null);
      expect(notifier.message, 'Server Failure');
      expect(listenerCallCount, 2);
    });
  });
}
