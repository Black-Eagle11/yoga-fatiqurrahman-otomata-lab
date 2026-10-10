import 'package:ditonton/data/models/episode_model.dart';
import 'package:ditonton/domain/entities/episode.dart';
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

  group('EpisodeModel', () {
    test('should be a subclass of Episode entity', () {
      final result = tEpisodeModel.toEntity();
      expect(result, tEpisodeEntity);
    });

    test('should support value equality (Equatable)', () {
      const same = EpisodeModel(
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

      expect(same, tEpisodeModel);
      expect(same.hashCode, tEpisodeModel.hashCode);
      // akses props biar getter props ke-cover
      expect(same.props, tEpisodeModel.props);
    });

    group('fromJson', () {
      test('should return a valid model from JSON map', () {
        final jsonMap = <String, dynamic>{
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
        };

        final result = EpisodeModel.fromJson(jsonMap);
        expect(result, tEpisodeModel);
      });

      test('should fill defaults when keys are missing', () {
        final jsonMap = <String, dynamic>{};

        final result = EpisodeModel.fromJson(jsonMap);

        expect(result.id, 0);
        expect(result.name, '');
        expect(result.overview, '');
        expect(result.stillPath, null);
        expect(result.airDate, null);
        expect(result.episodeNumber, 0);
        expect(result.seasonNumber, 0);
        expect(result.voteAverage, 0.0);
        expect(result.voteCount, 0);
        expect(result.productionCode, null);
        expect(result.runtime, null);
        expect(result.showId, 0);
      });

      test('should handle num -> double & int conversions', () {
        final jsonMap = <String, dynamic>{
          'id': 1,
          'name': 'E',
          'overview': 'O',
          'episode_number': 1,
          'season_number': 1,
          'vote_average': 8, // int -> double
          'vote_count': 10.0, // double -> int
          'production_code': null,
          'runtime': 45.0, // double -> int
          'show_id': 2.0, // double -> int
        };

        final result = EpisodeModel.fromJson(jsonMap);

        expect(result.voteAverage, 8.0);
        expect(result.voteCount, 10);
        expect(result.runtime, 45);
        expect(result.showId, 2);
      });
    });

    group('toJson', () {
      test('should return a JSON map containing proper data', () {
        final result = tEpisodeModel.toJson();

        final expected = <String, dynamic>{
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
        };

        expect(result, expected);
      });

      test('should include nulls when fields are null', () {
        const modelWithNulls = EpisodeModel(
          id: 1,
          name: '',
          overview: '',
          stillPath: null,
          airDate: null,
          episodeNumber: 0,
          seasonNumber: 0,
          voteAverage: 0.0,
          voteCount: 0,
          productionCode: null,
          runtime: null,
          showId: 0,
        );

        final result = modelWithNulls.toJson();

        expect(result, <String, dynamic>{
          'id': 1,
          'name': '',
          'overview': '',
          'still_path': null,
          'air_date': null,
          'episode_number': 0,
          'season_number': 0,
          'vote_average': 0.0,
          'vote_count': 0,
          'production_code': null,
          'runtime': null,
          'show_id': 0,
        });
      });
    });
  });
}
