import 'package:ditonton/data/models/episode_model.dart';
import 'package:ditonton/data/models/season_detail_model.dart';
import 'package:ditonton/domain/entities/episode.dart';
import 'package:ditonton/domain/entities/season_detail.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  const tEpisodeModel = EpisodeModel(
    id: 1001,
    name: 'Episode 1',
    overview: 'Episode overview',
    stillPath: '/still.jpg',
    airDate: '2020-05-05',
    episodeNumber: 1,
    seasonNumber: 1,
    voteAverage: 7.5,
    voteCount: 10,
    productionCode: 'S01E01',
    runtime: 60,
    showId: 1,
  );

  const tEpisodeEntity = Episode(
    airDate: '2020-05-05',
    episodeNumber: 1,
    id: 1001,
    name: 'Episode 1',
    overview: 'Episode overview',
    productionCode: 'S01E01',
    runtime: 60,
    seasonNumber: 1,
    showId: 1,
    stillPath: '/still.jpg',
    voteAverage: 7.5,
    voteCount: 10,
  );

  const tSeasonDetailModel = SeasonDetailModel(
    id: 100,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodes: <EpisodeModel>[tEpisodeModel],
  );

  const tSeasonDetailEntity = SeasonDetail(
    id: 100,
    name: 'Season 1',
    overview: 'Season overview',
    posterPath: '/season.jpg',
    seasonNumber: 1,
    airDate: '2020-05-05',
    episodes: <Episode>[tEpisodeEntity],
  );

  group('SeasonDetailModel', () {
    test('should be a subclass of SeasonDetail entity', () {
      final result = tSeasonDetailModel.toEntity();
      expect(result, tSeasonDetailEntity);
    });

    test('should support value equality (Equatable)', () {
      const same = SeasonDetailModel(
        id: 100,
        name: 'Season 1',
        overview: 'Season overview',
        posterPath: '/season.jpg',
        seasonNumber: 1,
        airDate: '2020-05-05',
        episodes: <EpisodeModel>[tEpisodeModel],
      );

      expect(same, tSeasonDetailModel);
      expect(same.hashCode, tSeasonDetailModel.hashCode);
      // akses props biar getter props ke-cover
      expect(same.props, tSeasonDetailModel.props);
    });

    group('fromJson', () {
      test('should return a valid model from JSON map', () {
        final jsonMap = <String, dynamic>{
          'id': 100,
          'name': 'Season 1',
          'overview': 'Season overview',
          'poster_path': '/season.jpg',
          'season_number': 1,
          'air_date': '2020-05-05',
          'episodes': [
            {
              'id': 1001,
              'name': 'Episode 1',
              'overview': 'Episode overview',
              'still_path': '/still.jpg',
              'air_date': '2020-05-05',
              'episode_number': 1,
              'season_number': 1,
              'vote_average': 7.5,
              'vote_count': 10,
              'production_code': 'S01E01',
              'runtime': 60,
              'show_id': 1,
            }
          ],
        };

        final result = SeasonDetailModel.fromJson(jsonMap);
        expect(result, tSeasonDetailModel);
      });

      test('should return empty episodes when episodes is null', () {
        final jsonMap = <String, dynamic>{
          'id': 1,
          'name': 'S',
          'overview': 'O',
          'poster_path': null,
          'season_number': 1,
          'air_date': null,
          'episodes': null,
        };

        final result = SeasonDetailModel.fromJson(jsonMap);

        expect(result.episodes, <EpisodeModel>[]);
      });

      test('should fill defaults when keys are missing', () {
        final jsonMap = <String, dynamic>{};

        final result = SeasonDetailModel.fromJson(jsonMap);

        expect(result.id, 0);
        expect(result.name, '');
        expect(result.overview, '');
        expect(result.posterPath, null);
        expect(result.seasonNumber, 0);
        expect(result.airDate, null);
        expect(result.episodes, <EpisodeModel>[]);
      });
    });

    group('toJson', () {
      test('should return a JSON map containing proper data', () {
        final result = tSeasonDetailModel.toJson();

        final expected = <String, dynamic>{
          'id': 100,
          'name': 'Season 1',
          'overview': 'Season overview',
          'poster_path': '/season.jpg',
          'season_number': 1,
          'air_date': '2020-05-05',
          'episodes': [
            {
              'id': 1001,
              'name': 'Episode 1',
              'overview': 'Episode overview',
              'still_path': '/still.jpg',
              'air_date': '2020-05-05',
              'episode_number': 1,
              'season_number': 1,
              'vote_average': 7.5,
              'vote_count': 10,
              'production_code': 'S01E01',
              'runtime': 60,
              'show_id': 1,
            }
          ],
        };

        expect(result, expected);
      });

      test('should include nulls when fields are null', () {
        const modelWithNulls = SeasonDetailModel(
          id: 1,
          name: '',
          overview: '',
          posterPath: null,
          seasonNumber: 0,
          airDate: null,
          episodes: <EpisodeModel>[],
        );

        final result = modelWithNulls.toJson();

        expect(result, <String, dynamic>{
          'id': 1,
          'name': '',
          'overview': '',
          'poster_path': null,
          'season_number': 0,
          'air_date': null,
          'episodes': <dynamic>[],
        });
      });
    });
  });
}
